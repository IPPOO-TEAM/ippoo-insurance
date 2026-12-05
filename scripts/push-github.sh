#!/bin/sh
# Publie l'état actuel du projet sur GitHub (IPPOO-TEAM/ippoo-insurance).
#
# Pourquoi un script plutôt qu'un simple `git push` :
#   - l'historique local de Figma Make contient d'anciens fichiers de secrets
#     (supprimés depuis) : seul un instantané propre de l'arborescence est publié ;
#   - Figma Make stocke les images en Git LFS : elles sont converties en fichiers
#     classiques pour que les clones et les builds Cloudflare marchent sans git-lfs ;
#   - le commit s'empile sur l'historique GitHub existant (jamais de force push).
#
# Usage : GITHUB_TOKEN=<jeton> sh scripts/push-github.sh ["message du commit"]
set -eu

REPO_URL="${GITHUB_REPO_URL:-https://github.com/IPPOO-TEAM/ippoo-insurance.git}"
BRANCH="${GITHUB_BRANCH:-main}"
SOURCE="${GITHUB_SOURCE_REF:-HEAD}"
: "${GITHUB_TOKEN:?Définissez GITHUB_TOKEN (jeton GitHub avec accès en écriture au dépôt).}"
export GITHUB_TOKEN

cd "$(git rev-parse --show-toplevel)"
MESSAGE="${1:-Mise à jour depuis Figma Make : $(git log -1 --format=%s "$SOURCE")}"
TRACKING="refs/remotes/github/$BRANCH"

# Le jeton n'est jamais écrit dans la configuration Git : un assistant
# d'identification éphémère le lit dans la variable d'environnement.
gh_git() {
  git -c credential.helper= \
    -c 'credential.helper=!f() { echo username=x-access-token; echo "password=$GITHUB_TOKEN"; }; f' \
    "$@"
}

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT INT TERM
index="$work/index"

# 1. Arborescence à publier, construite dans un index temporaire.
GIT_INDEX_FILE="$index" git read-tree "$SOURCE"

# Pointeurs Git LFS remplacés par le contenu réel des fichiers.
git lfs ls-files --name-only "$SOURCE" > "$work/lfs-files"
while IFS= read -r file; do
  mode=$(GIT_INDEX_FILE="$index" git --literal-pathspecs ls-files --stage -- "$file" | cut -d' ' -f1)
  blob=$(git cat-file blob "$SOURCE:$file" | git lfs smudge "$file" | git hash-object -w --no-filters --stdin)
  GIT_INDEX_FILE="$index" git update-index --cacheinfo "$mode,$blob,$file"
done < "$work/lfs-files"

# .gitattributes sans règles LFS : mêmes types de fichiers, marqués binaires.
attrs=$({
  echo "# Dépôt GitHub : fichiers binaires stockés tels quels (sans Git LFS)."
  git cat-file blob "$SOURCE:.gitattributes" \
    | sed -e '/^# Git LFS Tracking Rules/d' -e 's/filter=lfs diff=lfs merge=lfs -text/binary/'
} | git hash-object -w --no-filters --stdin)
GIT_INDEX_FILE="$index" git update-index --cacheinfo "100644,$attrs,.gitattributes"
tree=$(GIT_INDEX_FILE="$index" git write-tree)

# Garde-fou : aucun jeton GitHub ne doit partir dans le dépôt public.
if git grep -q -I -E 'gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{20,}' "$tree" --; then
  echo "Jeton GitHub détecté dans les fichiers : publication annulée." >&2
  exit 1
fi

# 2. Commit posé sur l'historique GitHub (ou premier commit si le dépôt est vide).
if gh_git ls-remote --exit-code --heads "$REPO_URL" "$BRANCH" > /dev/null; then
  gh_git fetch --quiet --no-tags "$REPO_URL" "+refs/heads/$BRANCH:$TRACKING"
  parent=$(git rev-parse "$TRACKING")
  if [ "$(git rev-parse "$parent^{tree}")" = "$tree" ]; then
    echo "GitHub ($BRANCH) est déjà à jour."
    exit 0
  fi
  commit=$(git commit-tree "$tree" -p "$parent" -m "$MESSAGE")
else
  commit=$(git commit-tree "$tree" -m "$MESSAGE")
fi

# 3. Envoi en avance rapide uniquement : GitHub refuse si l'historique diverge.
gh_git push "$REPO_URL" "$commit:refs/heads/$BRANCH"
git update-ref "$TRACKING" "$commit"
echo "Publié : $commit -> $REPO_URL ($BRANCH)"
