# JHipster Registry

[![Build Status][github-actions-build]][github-actions-url] [![Docker Pulls](https://img.shields.io/docker/pulls/jhipster/jhipster-registry.svg)](https://hub.docker.com/r/jhipster/jhipster-registry/)

This is the [JHipster](https://www.jhipster.tech/) registry service, based on [Spring Cloud Netflix](https://cloud.spring.io/spring-cloud-netflix/), [Eureka](https://github.com/Netflix/eureka) and [Spring Cloud Config](https://cloud.spring.io/spring-cloud-config/).

Full documentation is available on the [JHipster documentation for microservices](https://www.jhipster.tech/microservices-architecture).

## Running locally

You need Java 21 or 25, which are the versions the build accepts. Node.js 24 is only needed if you want hot reload of the client, because the Maven build installs its own copy.

To run the cloned repository:

- For development, run `./mvnw` to build the client and start the registry. For hot reload of client-side code, also run `./npmw install && ./npmw start` and open http://localhost:4200.
- For the production profile, run `./mvnw -Pprod`.

To build a Docker image and run it with Docker Compose:

```shell
./npmw run java:docker
docker compose -f src/main/docker/app.yml up -d
```

[github-actions-build]: https://github.com/jhipster/jhipster-registry/workflows/Build/badge.svg
[github-actions-docker]: https://github.com/jhipster/jhipster-registry/workflows/Docker%20Image/badge.svg

## Upgrading from 7.x

JHipster Registry 8 runs on Spring Boot 4 and keeps what 7.x had: Eureka, Spring Cloud Config, and the UI. Applications register and read their configuration the same way. These things change:

- It needs Java 21 or 25 to build and Java 21 or later to run. The Docker image comes with its own Java.
- A configuration repository that sets `jhipster.security.authentication.jwt.secret`, like `central-config/application.yml` does, keeps working. The registry logs a warning that asks for `base64-secret`, which it uses when both are set.
- Tokens issued by 7.x stay valid, so people who are signed in to the registry stay signed in.
- Eureka's own dashboard at `/registry` is gone. The registry's Instances, History, and Replicas screens show the same information.
- The registry runs on Tomcat instead of Undertow, so `server.undertow.*` properties no longer do anything.
- The Docker Compose files in `src/main/docker` use Keycloak 26 and Vault 2. If you used Vault in server mode, [migrate its data](#migrating-vault-data-from-registry-7x) before starting the new container.
- The Deploy to Heroku button still deploys 7.4.0.

## The registry password

The registry is secured, and applications sign in to it with the `admin` user to register and to read their configuration. There are two settings, and they have to agree:

- `spring.security.user.password` (`SPRING_SECURITY_USER_PASSWORD`) is the password of the `admin` user of the registry.
- `jhipster.registry.password` (`JHIPSTER_REGISTRY_PASSWORD`) is what applications put in the URLs they use to reach the registry, such as `http://admin:${jhipster.registry.password}@localhost:8761/eureka/`.

Because the password ends up in a URL, characters that mean something in a URL, such as `@`, `:` or `/`, must be percent-encoded there. For the password `p@ss`:

- Set `spring.security.user.password` to `p@ss` and `jhipster.registry.password` to `p%40ss`.
- The registry builds the URL to itself and to its replicas from `spring.security.user.password`, so also set `eureka.client.service-url.defaultZone` on the registry with the encoded password, for example `http://admin:p%40ss@localhost:8761/eureka/`.

The simplest way to avoid all of this is a password of letters and digits.

## HashiCorp Vault Integration

### Development Mode

`JHipster Registry` default integration uses a `vault` server with an in-memory backend. The data is not persistent, so you have to configure the secrets again after every restart. The in-memory configuration provides an easy way to test out the integration and later switch to the recommended server mode.

- Start vault server docker container:

```shell
docker compose -f src/main/docker/vault.yml up -d
```

- The default configured root token is `jhipster-registry`. We shall use the default secrets engine backend mounted on the `secrets` path. Configure secrets using either of `ui`, `cli` or `http`.
- Create a new secret sub-path `jhipster-registry/dev` and add the following secret in JSON format. Here `jhipster-registry` refers to the application name and `dev` refers to the development profile. Do follow the same convention to configure secrets of other applications.

```json
{
  "spring.security.user.password": "admin123!"
}
```

- Start `JHipster Registry` server in development mode using the following command (skipping execution of test cases):

```shell
./mvnw -DskipTests
```

- After successful start, open `http://localhost:8761/` in a browser. You shall require entering a new password as provided in the above vault configuration.

### Migrating Vault data from Registry 7.x

Registry 7.x mounted `src/main/docker/vault-config/data` at `/vault/file`. The new Compose file mounts the named volume `vault-data` there instead. **Compose does not copy your old data. Do not initialize a new Vault.** Development mode uses in-memory storage and has nothing to migrate.

1. Stop the old Vault before changing the Compose file. Back up the entire data directory, configuration and logs, and confirm you have the original unseal keys. Keep the old image and backup for rollback.
2. Follow [HashiCorp's upgrade guide](https://developer.hashicorp.com/vault/docs/upgrade) for your Vault versions, including any intermediate upgrades. Rehearse on an isolated copy first. Moving files between mounts does not upgrade their format.
3. Enable the [server mode](#server-mode) settings below, but do not start Vault yet. From the repository root, copy the stopped file backend into the empty volume. The example uses the original directory as a read-only source; adjust it if you upgraded a copy.

```shell
if docker compose -f src/main/docker/vault.yml config | grep -q 'source: vault-data'; then
  docker compose -f src/main/docker/vault.yml run --rm --no-deps --user 0:0 \
    --entrypoint sh -v "$PWD/src/main/docker/vault-config/data:/old:ro" vault -ec '
      test -d /old/core || { echo "Vault data not found" >&2; exit 1; }
      test -z "$(ls -A /vault/file)" || { echo "Vault volume is not empty" >&2; exit 1; }
      cp -a /old/. /vault/file/
      chown -R vault:vault /vault/file
    '
else
  echo "vault-data is not mounted at /vault/file. Enable the server mode settings in vault.yml first." >&2
fi
```

The first check matters: without the server mode settings, the copy goes into a temporary volume that `--rm` deletes, and the command still succeeds.

4. Start the server with `docker compose -f src/main/docker/vault.yml up -d`. Check `docker compose -f src/main/docker/vault.yml exec vault vault status`: `Storage Type` should be `file`, and `Initialized` and `Sealed` should both be `true`. `Storage Type inmem` with `Sealed false` means Vault started in development mode, which also shows `Initialized true`: stop it and enable the server mode settings. Unseal it with the original keys. Before starting the registry, give it a token that exists in the migrated Vault and can read the secrets path: the default `jhipster-registry` is the development-mode root token, which a migrated Vault doesn't have. Set the `SPRING_CLOUD_CONFIG_SERVER_VAULT_TOKEN` environment variable for the registry process, as the CI workflow does (with Docker Compose, add it to the `environment` list of the `jhipster-registry` service in `src/main/docker/app.yml`; exporting it in your shell isn't enough), or set `vault.token` in `bootstrap.yml` (see [server mode](#server-mode)) and rebuild, since an image built earlier keeps the old token. Then verify the registry reads its existing configuration. Skip the initialization steps below.
5. If Vault reports that it is uninitialized or the configuration is missing, stop it and check the mounts. To roll back, restore the old image and configuration with the untouched backup, not a data directory modified by a newer Vault. A rollback discards anything written to the new volume after unsealing, so note those changes before you roll back and apply them again afterwards. Do not use `down -v` on the server project.

#### Retrying an interrupted copy

If step 3 fails after writing files, the empty-volume check will block a retry. Keep Vault stopped. **Only remove a destination that was empty before this attempt and has never been used by a running Vault.** If you cannot confirm that, stop and preserve the volume.

1. Run `docker compose -f src/main/docker/vault.yml config` with the same project settings as the copy. Find the volume mounted at `/vault/file` and read its resolved `name` under `volumes.vault-data` (normally `jhipster-registry_vault-data`).
2. Run `docker volume inspect <destination-name>` and verify the Compose project and `vault-data` labels. Check `docker ps -a --filter volume=<destination-name>` for attached containers. If any are listed, do not force removal.
3. Remove only the confirmed incomplete destination with `docker volume rm <destination-name>`. Leave `vault-logs`, the original host directory and the backup untouched. Repeat step 3 of the migration to create and populate a fresh volume, then continue with step 4.

### Server Mode

`JHipster Registry` also provides configuration to use the native file system as the persistent backend.

- Uncomment the following configurations in [vault.yml](src/main/docker/vault.yml). You can refer [config.hcl](src/main/docker/vault-config/config/config.hcl) to view provided vault server configurations:

```yml
    command: server
    ulimits:
      memlock:
        soft: -1
        hard: -1
    volumes:
      - ./vault-config/config:/vault/config:ro
      - vault-logs:/vault/logs
      - vault-data:/vault/file
volumes:
  vault-logs:
  vault-data:
```

The data and the logs are kept in Docker volumes, because the Vault image does not run as root and cannot write to directories of the host. The remaining steps are for a **new** installation only. For an existing server, return to the [migration instructions](#migrating-vault-data-from-registry-7x).

- Start vault server docker container:

```shell
docker compose -f src/main/docker/vault.yml up -d
```

- Open `vault` server [`ui`](http://localhost:8200/ui/vault/init) to initialize master key shares. In this guide, we shall enter `1` as the number of key shares and `1` as the key threshold value. Do refer to vault documentation for recommended configuration. Note down the initial `root token` and the `key` and keep it at a safe place. You shall require the `key` to unseal the vault server after a restart.
- Enable secret engine backend `kv` and use `secret` as the mount path.
- Create a new secret sub-path `jhipster-registry/dev` and add the following secrets in JSON format. Here `jhipster-registry` refers to the application name and `dev` refers to the development profile. Do follow the same convention to configure secrets of other applications.

```json
{
  "spring.security.user.password": "admin123!"
}
```

- In this guide, we shall use the `token` authentication mechanism to retrieve secrets from the `vault` server. Update `bootstrap.yml` to specify `root token` in place of default dev token.

```yaml
vault:
  authentication: token
  token: jhipster-registry # In server mode, provide a token having read access on secrets
```

- Start `JHipster Registry` server in development mode using the following command (skipping execution of test cases):

```shell
./mvnw -DskipTests
```

- After successful start, you shall require entering a new password as provided in vault.

## OAuth 2.0 and OpenID Connect

OAuth is a stateful security mechanism, like HTTP Session. Spring Security provides excellent OAuth 2.0 and OIDC support, and this is leveraged by JHipster. If you’re not sure what OAuth and OpenID Connect (OIDC) are, please see [What the Heck is OAuth?](https://developer.okta.com/blog/2017/06/21/what-the-heck-is-oauth)

Please note that [JSON Web Token (JWT)](https://jwt.io/) is the default option when using the JHipster Registry. It has to be started with **oauth2** spring profile to enable the OAuth authentication.

In order to run your JHipster Registry with OAuth 2.0 and OpenID Connect:

- For development run `SPRING_PROFILES_ACTIVE=dev,oauth2,native ./mvnw`
- For production you can use environment variables. For example:

```
export SPRING_PROFILES_ACTIVE=prod,oauth2,api-docs
```

### Keycloak

[Keycloak](https://www.keycloak.org/) is the default OpenID Connect server configured with JHipster.

If you want to use Keycloak, you can follow the [documentation for Keycloak](https://www.jhipster.tech/security/#keycloak)

### Okta

If you'd like to use [Okta](https://www.okta.com/) instead of Keycloak, you can follow the [documentation for Okta](https://www.jhipster.tech/security/#okta)

### Auth0

If you'd like to use [Auth0](https://auth0.com/) instead of Keycloak, you can follow the [documentation for Auth0](https://www.jhipster.tech/security/#auth0)

\*NOTE: Using the JHipster Registry, add URLs for port 8761 too ("Allowed Callback URLs" and "Allowed Logout URLs")
