# Install Pact Broker

## Local installation

Run these commands from the repository root with Docker and Docker Compose available.

```bash
docker compose config --quiet
docker compose up -d --wait
curl -fsS http://127.0.0.1:9292/diagnostic/status/heartbeat
```

Open `http://127.0.0.1:9292` in your browser. The default configuration binds the Broker to loopback and stores its PostgreSQL data in a named volume.

## Installation behind Traefik

Use a hostname that resolves to your Traefik server. This example assumes Traefik uses an external Docker network named `proxy` and an HTTPS entrypoint named `websecure` that supplies the TLS configuration.

Create a permissions-restricted environment file outside the repository. Set `PACT_BROKER_HOST` to the hostname without the scheme, `PACT_BROKER_AUTH_USERNAME` to your chosen username, and `PACT_BROKER_AUTH_PASSWORD` and `PACT_POSTGRES_PASSWORD` to separate strong passwords.

Save this example as `compose.vps.yaml` alongside `compose.yaml` on your host. It routes the Broker through Traefik and keeps PostgreSQL on the project network. The VPS configuration requires credentials for both publication and API access.

```yaml
services:
  postgres:
    restart: unless-stopped
    environment:
      POSTGRES_PASSWORD: ${PACT_POSTGRES_PASSWORD:?Set PACT_POSTGRES_PASSWORD}

  pact-broker:
    image: docker.io/pactfoundation/pact-broker:3.2.0-pactbroker2.124.0-debian@sha256:3dc668654ada367d6d5966233416497485aa5eea5bfbbd404c18dbb09c57bca3
    restart: unless-stopped
    ports: !reset []
    environment:
      PACT_BROKER_DATABASE_URL: !reset null
      PACT_BROKER_DATABASE_HOST: postgres
      PACT_BROKER_DATABASE_NAME: pact_broker
      PACT_BROKER_DATABASE_USERNAME: pact
      PACT_BROKER_DATABASE_PASSWORD: ${PACT_POSTGRES_PASSWORD:?Set PACT_POSTGRES_PASSWORD}
      PACT_BROKER_BASE_URL: https://${PACT_BROKER_HOST:?Set PACT_BROKER_HOST}
      PACT_BROKER_BASIC_AUTH_USERNAME: ${PACT_BROKER_AUTH_USERNAME:?Set PACT_BROKER_AUTH_USERNAME}
      PACT_BROKER_BASIC_AUTH_PASSWORD: ${PACT_BROKER_AUTH_PASSWORD:?Set PACT_BROKER_AUTH_PASSWORD}
    healthcheck:
      test:
        - CMD
        - ruby
        - -rnet/http
        - -e
        - |
          uri = URI("http://127.0.0.1:9292/diagnostic/status/heartbeat")
          request = Net::HTTP::Get.new(uri)
          request.basic_auth(
            ENV.fetch("PACT_BROKER_BASIC_AUTH_USERNAME"),
            ENV.fetch("PACT_BROKER_BASIC_AUTH_PASSWORD")
          )
          Net::HTTP.start(uri.host, uri.port) { |http| http.request(request).value }
    networks:
      - default
      - proxy
    labels:
      - "traefik.enable=true"
      - "traefik.docker.network=proxy"
      - "traefik.http.routers.pact-broker.rule=Host(`${PACT_BROKER_HOST:?Set PACT_BROKER_HOST}`)"
      - "traefik.http.routers.pact-broker.entrypoints=websecure"
      - "traefik.http.services.pact-broker.loadbalancer.server.port=9292"

networks:
  proxy:
    external: true
```

Replace the environment file path, then validate the merged configuration and start the stack.

```bash
broker_compose() {
  docker compose --env-file /path/to/pact-broker.env -f compose.yaml -f compose.vps.yaml "$@"
}

broker_compose config --quiet
broker_compose up -d --wait --wait-timeout 120
broker_compose ps
```

Replace the example hostname and username. The first request should return `401`. The second should return `200` after curl prompts for the password.

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://pact.example.com/
curl -fsS --user your-broker-user https://pact.example.com/diagnostic/status/heartbeat
```
