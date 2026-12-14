#!/usr/bin/env bash
set -eu
source scripts/cloud-env.sh
export WEBKIT_DISABLE_DMABUF_RENDERER=1
export WEBKIT_INJECTED_BUNDLE_PATH="$WEBKIT_EXEC_PATH/injected-bundle"
exec xvfb-run -a dbus-run-session -- env LD_PRELOAD=/workspace/.toolbox/relocate.so "$@"
