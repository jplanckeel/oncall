from unittest.mock import patch

import pytest
import requests
from django.test import RequestFactory
from rest_framework import status

from apps.exotel.phone_provider import ExotelPhoneProvider
from apps.grafana_plugin.helpers.client import APIClient
from apps.phone_notifications.exceptions import FailedToMakeCall, FailedToStartVerification
from apps.user_management.exceptions import OrganizationMovedException
from apps.user_management.middlewares import OrganizationMovedMiddleware
from apps.zvonok.phone_provider import ZvonokPhoneProvider

TIMEOUT = 12


@pytest.fixture(autouse=True)
def outgoing_http_timeout(settings):
    settings.OUTGOING_HTTP_TIMEOUT = TIMEOUT


# requests.exceptions.ReadTimeout is not a requests.exceptions.ConnectionError. If it's not handled the notification task
# is retried, and the user may be called several times
@pytest.mark.django_db
@pytest.mark.parametrize("provider_class", [ExotelPhoneProvider, ZvonokPhoneProvider])
@pytest.mark.parametrize("method", ["make_call", "make_notification_call"])
def test_phone_call_timeout_is_a_failed_call(provider_class, method):
    with patch("requests.post", side_effect=requests.exceptions.ReadTimeout) as mock_post:
        with pytest.raises(FailedToMakeCall):
            getattr(provider_class(), method)("+1234567890", "message")

    mock_post.assert_called_once()
    assert mock_post.call_args.kwargs["timeout"] == TIMEOUT


@pytest.mark.django_db
@pytest.mark.parametrize(
    "provider_class,method",
    [(ExotelPhoneProvider, "send_verification_sms"), (ZvonokPhoneProvider, "make_verification_call")],
)
def test_phone_verification_timeout_is_a_failed_verification(provider_class, method, settings):
    settings.EXOTEL_SMS_VERIFICATION_TEMPLATE = "Your code is $verification_code"
    settings.ZVONOK_VERIFICATION_CAMPAIGN_ID = "1"

    with patch("requests.post", side_effect=requests.exceptions.ReadTimeout) as mock_post:
        with pytest.raises(FailedToStartVerification):
            getattr(provider_class(), method)("+1234567890")

    assert mock_post.call_args.kwargs["timeout"] == TIMEOUT


@pytest.mark.parametrize("kwargs,expected_timeout", [({}, TIMEOUT), ({"timeout": 3}, 3)])
def test_grafana_api_client_timeout(kwargs, expected_timeout):
    with patch("requests.get", side_effect=requests.exceptions.ReadTimeout, __name__="get") as mock_get:
        response, call_status = APIClient("http://example.com", "token").api_get("api/org", **kwargs)

    assert mock_get.call_args.kwargs["timeout"] == expected_timeout
    assert response is None
    assert call_status["connected"] is False


@pytest.mark.django_db
def test_organization_moved_middleware_timeout(make_organization, make_region):
    organization = make_organization(
        migration_destination=make_region(name="eu", slug="eu", oncall_backend_url="http://eu.example.com")
    )
    middleware = OrganizationMovedMiddleware(lambda request: None)

    with patch("requests.get", side_effect=requests.exceptions.ReadTimeout) as mock_get:
        response = middleware.process_exception(
            RequestFactory().get("/api/v1/users"), OrganizationMovedException(organization)
        )

    assert mock_get.call_args.kwargs["timeout"] == TIMEOUT
    assert response.status_code == status.HTTP_504_GATEWAY_TIMEOUT
