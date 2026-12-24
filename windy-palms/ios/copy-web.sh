#!/bin/sh
# Xcode build step: copies the game's web files into the app bundle as "web".
set -eu
from="$SRCROOT/.."
to="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/web"
rm -rf "$to"
mkdir -p "$to"
cp "$from/index.html" "$from/style.css" "$to/"
cp -R "$from/assets" "$from/src" "$from/vendor" "$to/"
rm -rf "$to/src/dev"
