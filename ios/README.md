# Hassle Free TV for iPhone and iPad

A native shell (Swift, no libraries) around `https://tv.ehfservices.com/`: blocks other websites, Face ID for Parent settings,
and Share → Hassle Free TV from YouTube (`Share/`). No Mac needed: GitHub Actions builds it (`.github/workflows/ios.yml`).

1. **Check it compiles:** GitHub → Actions → iOS app → Run workflow → `check`. Needs no secrets.
2. **TestFlight:** run it again with `testflight`. Needs these repository secrets (Settings → Secrets and variables → Actions):

| Secret | What |
|---|---|
| `IOS_P12_BASE64`, `IOS_P12_PASSWORD` | Apple Distribution certificate (.p12) and its password |
| `IOS_PROFILE_APP_BASE64` | Profile "Hassle Free TV App Store" |
| `IOS_PROFILE_SHARE_BASE64` | Profile "Hassle Free TV Share App Store" |
| `APP_STORE_CONNECT_API_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_API_KEY_BASE64` | App Store Connect API key (.p8) |

Copy a file as base64 in PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\file")) | Set-Clipboard`

The build number is the workflow run number. Raise `MARKETING_VERSION` in `project.yml` for each App Store release.
