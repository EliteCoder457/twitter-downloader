
const form = document.getElementById("extract-form");
const input = document.getElementById("url");
const status = document.getElementById("status");
const result = document.getElementById("result");
const extract = document.getElementById("extract");
const theme = document.getElementById("theme");

if (localStorage.getItem("theme") === "light") {
    document.body.classList.add("light");
    theme.textContent = "☾";
}

theme.addEventListener("click", () => {
    const light = document.body.classList.toggle("light");

    localStorage.setItem("theme", light ? "light" : "dark");
    theme.textContent = light ? "☾" : "☀";
});

document.getElementById("paste").addEventListener(
    "click", async () => {
        try {
            input.value = await navigator.clipboard.readText();
        } catch {
            input.focus();
            status.textContent = "Paste manually using Ctrl + V.";
        }
    }
);

function formatSize(bytes) {
    if (!bytes) return "Size unavailable";
    return (bytes / 1024 / 1024).toFixed(2) + " MB (approx.)";
}

form.addEventListener("submit", async event => {
    event.preventDefault();

    result.replaceChildren();
    result.hidden = true;

    status.className = "";
    status.textContent = "Extracting video...";
    extract.disabled = true;
    extract.textContent = "Please wait...";

    try {
        const response = await fetch("/extract", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                url: input.value.trim()
            })
        });

        if (response.status === 429) {
            throw new Error(
                "Too many requests. Try again in a minute."
            );
        }

        if (response.status === 413) {
            throw new Error("The submitted URL is too long.");
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Extraction failed.");
        }

        const title = document.createElement("h3");
        title.textContent = data.title || "Extracted Video";
        result.appendChild(title);

        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = data.videos[0].url;

        result.appendChild(video);

        data.videos.forEach(item => {
            const row = document.createElement("div");
            row.className = "quality-row";

            const details = document.createElement("div");

            const quality = document.createElement("strong");
            quality.textContent = item.quality;

            const size = document.createElement("small");
            size.textContent = formatSize(item.filesize);

            details.append(quality, size);

            const link = document.createElement("a");
            link.href = item.url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.className = "download";
            link.textContent = "Open / Save ↓";

            row.append(details, link);
            result.appendChild(row);
        });

        result.hidden = false;
        status.className = "success";
        status.textContent = "Video extracted successfully!";

    } catch (error) {
        status.className = "error";
        status.textContent = error.message;

    } finally {
        extract.disabled = false;
        extract.textContent = "Extract Video";
    }
});
