# syntax=docker/dockerfile:1.7
ARG PYTHON_IMAGE=python:3.13.16-alpine3.24
ARG UV_IMAGE=ghcr.io/astral-sh/uv:0.13.7

FROM ${UV_IMAGE} AS uv

###############################################################################
# python-base: shared by every stage. Latest Alpine security patches, non-root
# user and the virtualenv on the PATH.
###############################################################################
FROM ${PYTHON_IMAGE} AS python-base

ENV APP_USER=appuser \
    PYTHONUNBUFFERED=1 \
    VIRTUAL_ENV=/opt/venv \
    PATH=/opt/venv/bin:$PATH

# Create a group and user to run an app
RUN apk upgrade --no-cache && \
    addgroup --system --gid 2000 ${APP_USER} && \
    adduser --system --uid 1000 --ingroup ${APP_USER} ${APP_USER}

###############################################################################
# builder: compiles the Python dependencies into /opt/venv. Nothing from this
# stage reaches the prod image except the virtualenv itself.
###############################################################################
FROM python-base AS builder
ARG TARGETPLATFORM

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_NO_CACHE=1

COPY --from=uv /uv /usr/local/bin/uv

RUN apk add --no-cache \
    bash \
    build-base \
    linux-headers \
    pcre-dev \
    libffi-dev \
    libxslt-dev \
    libxml2-dev \
    postgresql-dev

WORKDIR /etc/app
COPY ./requirements.txt ./
RUN uv venv --python /usr/local/bin/python3 ${VIRTUAL_ENV} && \
    uv pip install -r requirements.txt

###############################################################################
# base / dev / dev-enterprise: development images (Tilt, docker-compose-developer,
# CI). They keep the build toolchain so extra requirements can be installed.
###############################################################################
FROM builder AS base

RUN apk add --no-cache \
    git \
    mariadb-connector-c-dev

# we intentionally have two COPY commands, this is to have the requirements.txt in a separate build step
# which only invalidates when the requirements.txt actually changes. This avoids having to unneccasrily reinstall deps (which is time-consuming)
# https://stackoverflow.com/questions/34398632/docker-how-to-run-pip-requirements-txt-only-if-there-was-a-change/34399661#34399661
COPY ./ ./

# Collect static files
RUN DJANGO_SETTINGS_MODULE=settings.prod_without_db DATABASE_TYPE=sqlite3 DATABASE_NAME=/var/lib/oncall/oncall.db SECRET_KEY="ThEmUsTSecretKEYforBUILDstage123" SILK_PROFILER_ENABLED="True" python manage.py collectstatic --no-input

# Create SQLite database, silk profiles dir (shared between uwsgi workers) and prometheus_client dir
# (shared between uwsgi workers), then hand the app folder over to the app user (dev images mount the code)
RUN mkdir -p /var/lib/oncall /tmp/silk_profiles /tmp/prometheus_django_metrics && \
    DATABASE_TYPE=sqlite3 DATABASE_NAME=/var/lib/oncall/oncall.db python manage.py create_sqlite_db && \
    chown -R ${APP_USER}:${APP_USER} /etc/app /var/lib/oncall /tmp/silk_profiles /tmp/prometheus_django_metrics
ENV prometheus_multiproc_dir="/tmp/prometheus_django_metrics"

FROM base AS dev
RUN apk add --no-cache sqlite mysql-client postgresql-client
RUN uv pip install -r requirements-dev.txt

FROM dev AS dev-enterprise
RUN uv pip install -r requirements-enterprise-docker.txt

###############################################################################
# prod: hardened runtime image.
#  - no compiler, headers, git, pip, setuptools or uv
#  - only the shared libraries the compiled wheels actually link against
#  - application code owned by root and read-only for the app user
#  - only the data/tmp directories are writable by the app user
#  - no setuid/setgid binaries
#  - runs as non-root (uid 1000, gid 2000)
###############################################################################
FROM python-base AS prod

ARG VERSION=dev
ARG REVISION=unknown
ARG CREATED=unknown
LABEL org.opencontainers.image.title="Grafana OnCall engine" \
      org.opencontainers.image.description="Grafana OnCall engine (community maintained, hardened build)" \
      org.opencontainers.image.source="https://github.com/jplanckeel/oncall" \
      org.opencontainers.image.licenses="AGPL-3.0-only" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${REVISION}" \
      org.opencontainers.image.created="${CREATED}"

ENV PYTHONDONTWRITEBYTECODE=1 \
    prometheus_multiproc_dir="/tmp/prometheus_django_metrics" \
    PROMETHEUS_MULTIPROC_DIR="/tmp/prometheus_django_metrics" \
    CELERY_BEAT_SCHEDULE_FILENAME="/var/lib/oncall/celerybeat-schedule"

COPY --from=builder /opt/venv /opt/venv

# Install the runtime shared libraries required by the compiled dependencies (psycopg2, uwsgi, lxml, ...),
# detected from the ELF files of the virtualenv. Libraries bundled inside wheels are skipped.
# bash is needed by celery_with_exporter.sh and the helm chart probes.
RUN apk add --no-cache --virtual .scan-deps pax-utils && \
    find /opt/venv -name '*.so*' -type f -exec basename {} \; | sort -u > /tmp/bundled-libs && \
    runDeps="$(scanelf --needed --nobanner --format '%n#p' --recursive /opt/venv \
        | tr ',' '\n' | sort -u | grep -vxFf /tmp/bundled-libs | grep -v '^libc\.so' \
        | awk 'system("[ -e /usr/local/lib/" $1 " ]") == 0 { next } { print "so:" $1 }')" && \
    apk add --no-cache --virtual .run-deps bash $runDeps && \
    apk del --no-network .scan-deps && \
    rm -f /tmp/bundled-libs

# pip/setuptools/wheel of the base image are not needed at runtime (the app uses /opt/venv),
# and setuid/setgid bits are dropped.
RUN /usr/local/bin/python3 -m pip uninstall --no-cache-dir -y pip setuptools wheel && \
    rm -rf /usr/local/lib/python3*/ensurepip /usr/local/bin/pip* /root/.cache && \
    find / -xdev -type f -perm /6000 -exec chmod a-s {} +

WORKDIR /etc/app
COPY ./ ./

RUN rm -f Dockerfile requirements-dev.* requirements-enterprise* conftest.py tox.ini wait_for_test_mysql_start.sh && \
    python -m compileall -q -j 0 /etc/app && \
    # Collect static files
    DJANGO_SETTINGS_MODULE=settings.prod_without_db DATABASE_TYPE=sqlite3 DATABASE_NAME=/var/lib/oncall/oncall.db SECRET_KEY="ThEmUsTSecretKEYforBUILDstage123" SILK_PROFILER_ENABLED="True" python manage.py collectstatic --no-input && \
    # Create SQLite database and the writable runtime directories
    mkdir -p /var/lib/oncall /tmp/silk_profiles /tmp/prometheus_django_metrics && \
    DATABASE_TYPE=sqlite3 DATABASE_NAME=/var/lib/oncall/oncall.db python manage.py create_sqlite_db && \
    chown -R root:root /etc/app && chmod -R u=rwX,go=rX /etc/app && \
    chown -R ${APP_USER}:${APP_USER} /var/lib/oncall /tmp/silk_profiles /tmp/prometheus_django_metrics && \
    chmod 0750 /var/lib/oncall

EXPOSE 8080

# Change to a non-root user (number is required by Kubernetes runAsNonRoot check)
USER 1000:2000

CMD [ "uwsgi", "--ini", "uwsgi.ini" ]
