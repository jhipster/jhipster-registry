#!/bin/bash

echo "JHipster Registry will start in ${JHIPSTER_SLEEP}s..." && sleep ${JHIPSTER_SLEEP}

# usage: file_env VAR [DEFAULT]
#    ie: file_env 'XYZ_DB_PASSWORD' 'example'
# (will allow for "$XYZ_DB_PASSWORD_FILE" to fill in the value of
#  "$XYZ_DB_PASSWORD" from a file, especially for Docker's secrets feature)
file_env() {
    local var="$1"
    local fileVar="${var}_FILE"
    local def="${2:-}"
    if [[ ${!var:-} && ${!fileVar:-} ]]; then
        echo >&2 "error: both $var and $fileVar are set (but are exclusive)"
        exit 1
    fi
    local val="$def"
    if [[ ${!var:-} ]]; then
        val="${!var}"
    elif [[ ${!fileVar:-} ]]; then
        val="$(< "${!fileVar}")"
    fi

    if [[ -n $val ]]; then
        export "$var"="$val"
    fi

    unset "$fileVar"
}

file_env 'JHIPSTER_REGISTRY_PASSWORD'

# -XX:-UseBASE64Intrinsics turns off the JVM's hardware-accelerated Base64 decoding, to mitigate Java4Shell (CVE-2026-114938,
# https://openjdk.org/groups/vulnerability/advisories/2026-11-17) until the JDK of the image is patched. It only costs Base64
# speed, and it comes after JAVA_OPTS so an option there can't turn the intrinsic back on.
exec java ${JAVA_OPTS} -XX:-UseBASE64Intrinsics -noverify -XX:+AlwaysPreTouch -Djava.security.egd=file:/dev/./urandom -cp /app/resources/:/app/classes/:/app/libs/* "tech.jhipster.registry.JHipsterRegistryApp"  "$@"
