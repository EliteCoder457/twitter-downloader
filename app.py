
from flask import Flask, request, jsonify, render_template
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import yt_dlp
import re

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 4096

limiter = Limiter(
    get_remote_address,
    app=app,
    storage_uri="memory://"
)


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/extract", methods=["POST"])
@limiter.limit("5 per minute; 50 per hour")
@limiter.shared_limit("60 per minute", scope="extraction")
def extract():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    url = data.get("url", "")

    if not isinstance(url, str):
        return jsonify({"error": "Invalid URL"}), 400

    match = re.fullmatch(
        r"https://(?:www\.)?(?:x\.com|twitter\.com)/"
        r"([A-Za-z0-9_]+)/status/([0-9]+)"
        r"(/video/[0-9]+)?(?:[?#][^\s]*)?",
        url.strip()
    )

    if not match:
        return jsonify({
            "error": "Enter a valid Twitter/X URL"
        }), 400

    url = (
        f"https://x.com/{match[1]}/status/{match[2]}"
        f"{match[3] or '/video/1'}"
    )

    options = {
        "quiet": True,
        "skip_download": True,
        "noplaylist": True,
        "socket_timeout": 15,
        "retries": 1,
        "cachedir": False,
        "allowed_extractors": ["twitter"]
    }

    try:
        with yt_dlp.YoutubeDL(options) as ydl:
            info = ydl.extract_info(url, download=False)

        videos = []

        for f in info.get("formats", []):
            if (
                f.get("ext") == "mp4"
                and f.get("protocol") == "https"
                and f.get("height")
                and f.get("url", "").startswith(
                    "https://video.twimg.com/"
                )
                and f.get("acodec") != "none"
                and f.get("vcodec") != "none"
            ):
                videos.append({
                    "quality": f"{f['height']}p",
                    "height": f["height"],
                    "url": f["url"],
                    "filesize": (
                        f.get("filesize")
                        or f.get("filesize_approx")
                    )
                })

        videos.sort(
            key=lambda x: x["height"],
            reverse=True
        )

        if not videos:
            return jsonify({
                "error": "No compatible MP4 video found"
            }), 404

        return jsonify({
            "success": True,
            "title": info.get("title"),
            "thumbnail": info.get("thumbnail"),
            "videos": videos
        })

    except Exception:
        app.logger.exception("Extraction failed")
        return jsonify({
            "error": "Unable to extract video"
        }), 422


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
