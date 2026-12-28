#!/usr/bin/env bash
set -euo pipefail
version=$(node -p "require('./package.json').version")
tag="v$version"
[[ "$GITHUB_REF_NAME" == "wydaj-$tag" ]]
[[ "$(git ls-remote origin refs/heads/main | cut -f1)" == "$GITHUB_SHA" ]]
if gh release view "$tag" >/dev/null 2>&1; then exit 1; fi
[[ -z "$(git ls-remote origin "refs/tags/$tag")" ]]
previous=$(gh release view --json tagName --jq .tagName)
[[ "$previous" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ && "$previous" != "$tag" ]]
[[ "$(printf '%s\n' "${previous#v}" "$version" | sort -V | tail -1)" == "$version" ]]
setup="Scan-Setup-$version.exe"
cmp dist/Scan-Windows.exe "dist/$setup"
(cd dist && sha256sum Scan-Windows.exe Scan-Windows7.exe "$setup" > SHA256SUMS.txt)
gh release create "$tag" --target "$GITHUB_SHA" --draft --title "Scan by Paker $tag" --notes-file RELEASE.md dist/Scan-Windows.exe dist/Scan-Windows7.exe "dist/$setup" dist/SHA256SUMS.txt
release_id=$(gh api "repos/$GITHUB_REPOSITORY/releases?per_page=100" --jq ".[] | select(.draft and .tag_name == \"$tag\" and .target_commitish == \"$GITHUB_SHA\") | .id")
[[ "$release_id" =~ ^[0-9]+$ ]]
mkdir verified-release
printf '%s\n' Scan-Windows.exe Scan-Windows7.exe "$setup" SHA256SUMS.txt | sort > expected-assets.txt
gh api "repos/$GITHUB_REPOSITORY/releases/$release_id/assets" --jq '.[].name' | sort > actual-assets.txt
diff -u expected-assets.txt actual-assets.txt
while IFS=$'\t' read -r asset_id asset_name; do
  case "$asset_name" in Scan-Windows.exe|Scan-Windows7.exe|"$setup"|SHA256SUMS.txt) ;; *) exit 1;; esac
  gh api -H 'Accept: application/octet-stream' "repos/$GITHUB_REPOSITORY/releases/assets/$asset_id" > "verified-release/$asset_name"
done < <(gh api "repos/$GITHUB_REPOSITORY/releases/$release_id/assets" --jq '.[] | [.id, .name] | @tsv')
cmp dist/SHA256SUMS.txt verified-release/SHA256SUMS.txt
(cd verified-release && sha256sum -c SHA256SUMS.txt)
[[ "$(git ls-remote origin refs/heads/main | cut -f1)" == "$GITHUB_SHA" ]]
[[ -z "$(git ls-remote origin "refs/tags/$tag")" ]]
published=$(gh api --method PATCH "repos/$GITHUB_REPOSITORY/releases/$release_id" -F draft=false -f make_latest=true)
[[ "$(jq -r .draft <<<"$published")" == false ]]
[[ "$(git ls-remote origin "refs/tags/$tag" | cut -f1)" == "$GITHUB_SHA" ]]
