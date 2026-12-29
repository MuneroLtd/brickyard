# shellcheck shell=bash
# Sourced by shots-vm.sh and browser-check-vm.sh, which copy the built catalogue to a scratch folder on another host
# and run a browser there. Everything in that folder is deleted and re-owned over ssh, so the folder is checked here
# first, and only the parts the scripts create inside it are ever deleted. ./ctl.sh sources it too, for the words and
# remote paths of a deploy.

# check_word NAME VALUE PATTERN: refuse a value that does not match PATTERN (a bash regex).
check_word() {
  if [[ ! "$2" =~ $3 ]]; then
    echo "refusing $1='$2': it must match $3" >&2
    return 1
  fi
}

# check_work_dir NAME VALUE: an absolute path of at least two parts made of letters, digits, '.', '_' and '-' (so it
# needs no quoting beyond single quotes on the remote shell), no '.' or '..' parts, not '/', and not a home folder.
check_work_dir() {
  local name="$1" dir="$2"
  if [[ -z "$dir" ]]; then
    echo "refusing $name: it is empty" >&2
    return 1
  fi
  if [[ ! "$dir" =~ ^(/[A-Za-z0-9._-]+){2,}$ ]]; then
    echo "refusing $name='$dir': give an absolute path of two or more parts (letters, digits, '.', '_', '-'; no trailing slash), e.g. /srv/scratch/brickyard" >&2
    return 1
  fi
  case "$dir/" in
    */./* | */../*)
      echo "refusing $name='$dir': no '.' or '..' parts" >&2
      return 1
      ;;
  esac
  if [[ "$dir" =~ ^/(root|home/[^/]+)$ ]]; then
    echo "refusing $name='$dir': that is a home folder" >&2
    return 1
  fi
}

# prepare_work HOST DIR FILES...: on HOST, refuse DIR if it is that account's home folder, then empty DIR/dist, DIR/out
# and the named files (nothing else in DIR is touched) and create dist and out again.
prepare_work() {
  local host="$1" dir="$2"
  shift 2
  local files=""
  for f in "$@"; do files="$files '$dir/$f'"; done
  ssh "$host" "set -e; [ '$dir' != \"\$HOME\" ] || { echo 'refusing $dir: it is the home folder on $host' >&2; exit 3; }; mkdir -p '$dir'; rm -rf '$dir/dist' '$dir/out'$files; mkdir -p '$dir/dist' '$dir/out'"
}
