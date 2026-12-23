package plugin

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"

	"github.com/grafana/grafana-plugin-sdk-go/backend"
)

// fakeBackend plays both Grafana and the OnCall engine.
type fakeBackend struct {
	*httptest.Server
	syncStatus      atomic.Int32
	syncCalls       atomic.Int32
	engineConnected atomic.Bool
}

func newFakeBackend(t *testing.T) *fakeBackend {
	t.Helper()
	f := &fakeBackend{}
	f.syncStatus.Store(http.StatusOK)
	mux := http.NewServeMux()
	respond := func(body string) http.HandlerFunc {
		return func(w http.ResponseWriter, _ *http.Request) { fmt.Fprint(w, body) }
	}
	mux.HandleFunc("/api/org", respond(`{}`))
	mux.HandleFunc("/api/org/users", respond(`[{"userId":1,"login":"u0"},{"userId":2,"login":"u1"},{"userId":3,"login":"u2"},{"userId":4,"login":"u3"}]`))
	mux.HandleFunc("/api/teams/search", respond(`{"teams":[]}`))
	mux.HandleFunc("/api/users/{id}/teams", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, `[{"id":%s}]`, r.PathValue("id"))
	})
	mux.HandleFunc("/api/internal/v1/health/", respond(`ok`))
	mux.HandleFunc("/api/internal/v1/plugin/v2/status", func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprintf(w, `{"connection_to_grafana":{"url":"http://grafana","connected":%t,"status_code":502}}`, f.engineConnected.Load())
	})
	mux.HandleFunc("/api/internal/v1/plugin/v2/sync", func(w http.ResponseWriter, _ *http.Request) {
		f.syncCalls.Add(1)
		w.WriteHeader(int(f.syncStatus.Load()))
	})
	f.Server = httptest.NewServer(mux)
	t.Cleanup(f.Close)
	return f
}

func newTestApp(t *testing.T) *App {
	t.Helper()
	inst, err := NewInstance(context.Background(), backend.AppInstanceSettings{})
	if err != nil {
		t.Fatal(err)
	}
	return inst.(*App)
}

func callResource(t *testing.T, app *App, f *fakeBackend, method, path string, user *backend.User) *backend.CallResourceResponse {
	t.Helper()
	settings, err := json.Marshal(OnCallPluginSettingsJSONData{
		OnCallAPIURL: f.URL, GrafanaURL: f.URL + "/", StackID: 5, OrgID: 100, License: OPEN_SOURCE_LICENSE_NAME,
	})
	if err != nil {
		t.Fatal(err)
	}
	ctx := backend.WithGrafanaConfig(context.Background(), backend.NewGrafanaCfg(map[string]string{}))
	var sender mockCallResourceResponseSender
	err = app.CallResource(ctx, &backend.CallResourceRequest{
		Method: method,
		Path:   strings.Split(path, "?")[0],
		URL:    path,
		PluginContext: backend.PluginContext{
			PluginID:            "grafana-oncall-app",
			PluginVersion:       "1.0.0",
			User:                user,
			AppInstanceSettings: &backend.AppInstanceSettings{JSONData: settings},
		},
	}, &sender)
	if err != nil {
		t.Fatal(err)
	}
	return sender.response
}

// Run with -race: requests of different users used to write to the cache maps concurrently.
func TestGetUserForHeaderConcurrentUsers(t *testing.T) {
	f := newFakeBackend(t)
	app := newTestApp(t)
	settings := &OnCallPluginSettings{GrafanaURL: f.URL + "/", ExternalServiceAccountEnabled: true}

	var wg sync.WaitGroup
	for i := range 40 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			id := i%4 + 1
			user, err := app.GetUserForHeader(settings, &backend.User{Login: fmt.Sprintf("u%d", id-1)})
			if err != nil {
				t.Errorf("unexpected error: %v", err)
				return
			}
			if user.ID != id || len(user.Teams) != 1 || user.Teams[0] != id {
				t.Errorf("wrong user returned: %+v", user)
			}
		}()
	}
	wg.Wait()

	if calls := atomic.LoadInt32(&app.TeamForUserCallCount); calls != 4 {
		t.Errorf("expected teams to be fetched once per user, got %d calls", calls)
	}
	if teams := app.allUsersCache["u0"].Teams; teams != nil {
		t.Errorf("the shared user must not be modified, got teams %v", teams)
	}
}

func TestProxyWithoutUserReturnsError(t *testing.T) {
	res := callResource(t, newTestApp(t), newFakeBackend(t), http.MethodGet, "users", nil)
	if res.Status != http.StatusBadRequest {
		t.Fatalf("expected status 400, got %d", res.Status)
	}
}

func TestSyncIsRetriedAfterEngineRejectsIt(t *testing.T) {
	f := newFakeBackend(t)
	app := newTestApp(t)
	user := &backend.User{Login: "u0"}
	doSync := func() {
		t.Helper()
		if res := callResource(t, app, f, http.MethodPost, "plugin/sync?wait=true", user); res.Status != http.StatusOK {
			t.Fatalf("unexpected status %d: %s", res.Status, res.Body)
		}
		// release the lock now instead of after the 5 minutes delay
		if app.timer.Stop() {
			app.syncMutex.Unlock()
		}
	}

	f.syncStatus.Store(http.StatusInternalServerError)
	doSync()
	f.syncStatus.Store(http.StatusOK)
	doSync()
	if calls := f.syncCalls.Load(); calls != 2 {
		t.Fatalf("a rejected sync must be sent again, got %d calls", calls)
	}
	doSync()
	if calls := f.syncCalls.Load(); calls != 2 {
		t.Fatalf("an accepted sync must not be sent again, got %d calls", calls)
	}
}

func TestStatusReportsEngineToGrafanaFailure(t *testing.T) {
	f := newFakeBackend(t)
	res := callResource(t, newTestApp(t), f, http.MethodGet, "plugin/status", &backend.User{Login: "u0"})
	var status OnCallStatus
	if err := json.Unmarshal(res.Body, &status); err != nil {
		t.Fatalf("%v: %s", err, res.Body)
	}
	if !status.PluginConnection.GrafanaURLFromPlugin.Ok {
		t.Errorf("plugin to grafana connection should be ok: %+v", status.PluginConnection.GrafanaURLFromPlugin)
	}
	fromEngine := status.PluginConnection.GrafanaURLFromEngine
	if fromEngine.Ok || !strings.Contains(fromEngine.Error, "502") {
		t.Errorf("engine to grafana failure should be reported, got %+v", fromEngine)
	}
}

func TestOnCallSyncEqualTeamMembers(t *testing.T) {
	members := func(m map[int][]int) *OnCallSync { return &OnCallSync{TeamMembers: m} }
	for _, tc := range []struct {
		name string
		a, b map[int][]int
		want bool
	}{
		{"same members in another order", map[int][]int{1: {1, 2}}, map[int][]int{1: {2, 1}}, true},
		{"member replaced", map[int][]int{1: {1, 2}}, map[int][]int{1: {1, 3}}, false},
		{"member added", map[int][]int{1: {1}}, map[int][]int{1: {1, 2}}, false},
		{"different team", map[int][]int{1: {1}}, map[int][]int{2: {1}}, false},
		{"different empty team", map[int][]int{1: nil}, map[int][]int{2: nil}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := members(tc.a).Equal(members(tc.b)); got != tc.want {
				t.Errorf("Equal() = %t, want %t", got, tc.want)
			}
		})
	}
}
