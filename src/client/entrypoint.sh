#!/bin/sh
set -e
: "${API_GATEWAY_UPSTREAM:=http://api-gateway:3000}"
envsubst '${API_GATEWAY_UPSTREAM}' < /etc/nginx/conf.d/default.conf.template > /etc/nginx/conf.d/default.conf
exec nginx -g "daemon off;"
