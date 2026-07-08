<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/heading.png">
    <img src="images/heading-dark.png" width="80%">
  </picture>
</p>

<p align="center">
  <strong>KoInsight</strong> brings your <a href="https://koreader.rocks" target="_blank">KOReader</a> reading stats to life with a clean, web-based dashboard.
</p>

<p align="center">
  <a href='https://coveralls.io/github/GeorgeSG/KoInsight'><img src='https://coveralls.io/repos/github/GeorgeSG/KoInsight/badge.svg' alt='Coverage Status' /></a>
</p>

<p align="center">
   <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/screenshots/stats_1_d.png">
    <img src="images/screenshots/stats_1_l.png" width="100%">
  </picture>
</p>

# Features

- 📈 Interactive dashboard with charts and insights
- ✏️ Highlights sync
- 🔄 KOReader plugin for syncing reading stats
- 📱 Multi-device support
- 📤 Manual .sqlite upload supported
- ♻️ Act as a KOReader (kosync) sync server
- 🖼️ Automatic book covers (OpenLibrary + Google Books)
- 🏠 Fully self-hostable (Docker image available)

# Book covers

KOReader's database does not contain cover images, so KoInsight fetches them
from external providers (OpenLibrary and Google Books):

- **Automatic:** after every sync/upload, the server looks up covers for any
  book that doesn't have one yet and downloads the best match in the background.
  Opening a book without a cover also triggers a one-off lookup.
- **Manual override:** the "Cover Selector" tab lets you search both providers
  by title/author and pick a cover, or upload your own image.

Covers are cached under `data/covers`. Books with no match are retried
periodically (see `COVERS_MISS_RETRY_DAYS`). Auto-fetch can be tuned via the
[environment variables](#environment-variables) below.

# Screenshots

<table>
  <tr>
    <td><strong>Home page</strong></td>
    <td><strong>Book view</strong></td>
  </tr>
  <tr>
    <td><img src="images/screenshots/book_ld.png" width="300"/></td>
    <td><img src="images/screenshots/home_ld.png" width="300"/></td>
  </tr>
  <tr>
    <td><strong>Statistics</strong></td>
    <td><strong>Statistics</strong></td>
  </tr>
  <tr>
    <td><img src="images/screenshots/stats_1_ld.png" width="300"/></td>
    <td><img src="images/screenshots/stats_2_ld.png" width="300"/></td>
  </tr>
</table>

See all [screenshots](/images/screenshots/)


# Installation
Using [Docker](https://docker.com) and [Docker Compose](https://docs.docker.com/compose/)

Add the following to your `compose.yaml` file:

```yaml
name: koinsight
services:
  koinsight:
    image: ghcr.io/georgesg/koinsight:latest
    restart: unless-stopped
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
```
Run `docker compose up -d`.

# Configuration

## Environment variables
KoInsight can be configured using the following environment variables:

- `HOSTNAME`: The hostname or IP address where the server will listen.<br>
  *Default:* `localhost`
- `PORT`: The port number for the web server.<br>
  *Default:* `3000`
- `MAX_FILE_SIZE_MB`: Maximum allowed size (in megabytes) for uploaded files.<br>
  *Default:* `100`
- `DATA_PATH`: Path to the directory where KoInsight data (such as stats or uploads) will be stored.<br>
  *Default:* `../../../data` or `/app/data` in Docker.

### Covers
- `COVERS_AUTO_FETCH`: Automatically fetch missing covers after a sync/upload (`true`/`false`).<br>
  *Default:* `true`
- `GOOGLE_BOOKS_API_KEY`: Optional Google Books API key. Google Books works without a key for light usage; a key raises rate limits and reliability.<br>
  *Default:* _(none)_
- `COVERS_AUTO_FETCH_CONCURRENCY`: How many covers to fetch in parallel in the background job.<br>
  *Default:* `3`
- `COVERS_MISS_RETRY_DAYS`: Days to wait before retrying a book whose cover couldn't be found.<br>
  *Default:* `14`

# Usage

## Reading statistics

To start seeing data in KoInsight, you need to upload your reading statistics.
Currently, there are two ways to do this:

1. **Manual upload**: Extract your `statistics.sqlite` (in settings folder) file from KOReader and upload it using the **"Upload Statistics DB"** button in KoInsight.
2. **Sync plugin**: Install and configure the KoInsight plugin in KOReader to sync your data directly.

### KOReader sync plugin
The KoInsight plugin syncs your reading statistics from KOReader to KoInsight.

**Installation:**
1. Download the plugin ZIP bundle from the **"KOReader Plugin"** button in the main menu.
1. Extract it into your `KOReader/plugins/` folder.
1. For the plugin to be installed correctly, the file structure should look like this:
    ```
    koreader
    └── plugins
        └── koinsight.koplugin
            ├── _meta.lua
            ├── main.lua
            └── ...
    ```

**Usage:**
1. Open the KOReader app.
1. Go to the **Tools** menu and open **KoInsight** (it should be below "More tools").
1. Click **Configure KoInsight** and enter your KoInsight server URL (e.g., `http://server-ip:3000`).
    - ⚠️ Make sure your KOReader device has network access to the server.
1. Click **Sync** in the KoInsight plugin menu.

Reload the KoInsight web dashboard. If everything went well (🤞), your data should appear.

### Manual Upload: `statistics.sqlite`
1. Open a file manager on your KOReader device.
1. Navigate to the `KOReader/settings/` folder.
1. Locate the `statistics.sqlite` file.
1. Copy it to your computer.
1. Upload it to KoInsight using the **"Upload Statistics DB"** button.
1. Reload the KoInsight web dashboard.

Every time you need to reupload data, you would need to upload the statistics database file again.


## Use as progress sync server

You can use your KoInsight instance as a KOReader sync server. This allows you to sync your reading progress across multiple devices.

1. Open the KOReader app.
1. Go to the **Tools** menu and open **Progress sync**
1. Set the server URL to your KoInsight instance (e.g., `http://server-ip:3000`).
1. Register an account and login.
1. Sync your progress.

The progress sync data should appear in the **"Progress syncs"** page in KoInsight.

# Development
See [DEVELOPMENT.md](DEVELOPMENT.md) for development setup and instructions.

# Roadmap
(a.k.a things I want to do)

See [Project board](https://github.com/users/GeorgeSG/projects/2)
