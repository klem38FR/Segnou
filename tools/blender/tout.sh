#!/bin/sh
# Rend plusieurs bâtiments de front, un fil chacun : PY=<python avec bpy> ./tout.sh "id id ..." [options de rendre.py] ; ids vides = tous.
cd "$(dirname "$0")" || exit 1
ids=${1:-$("$PY" -c 'import batiments; print(*batiments.TOUS)')}; shift
echo "$ids" | tr ' ' '\n' | FILS=1 xargs -P "${TACHES:-4}" -n 1 sh -c '"$PY" rendre.py "$@" 2>&1 | grep -v Saved' _ "$@"
