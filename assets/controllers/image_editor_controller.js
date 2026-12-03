import { Controller } from "@hotwired/stimulus";

export default class extends Controller {
    static targets = [
        "imageCanvas", "gridCanvas", "rows", "seats", "blackWhite",
        "imageList", "host", "port", "qr", "publishStatus", "publishButton"
    ];

    connect() {
        this.images = [];
        this.image = null;
        this.activeIndex = -1;
        this.hostTarget.value = ["localhost", "127.0.0.1"].includes(window.location.hostname)
            ? ""
            : window.location.hostname;
        this.portTarget.value = window.location.port || "8000";
        this.refreshQr();
    }

    imageSelected(event) {
        const file = event.detail.file;
        if (!file || !file.type.startsWith("image/")) return;

        const url = URL.createObjectURL(file);
        const image = new Image();

        image.onload = () => {
            const index = this.images.length;
            this.images.push({ name: file.name, url, image });
            this.selectImageByIndex(index);
            this.renderImageList();
        };

        image.onerror = () => {
            URL.revokeObjectURL(url);
            alert("Impossible de charger cette image.");
        };

        image.src = url;
    }

    renderImageList() {
        this.imageListTarget.replaceChildren();

        if (this.images.length === 0) {
            const message = document.createElement("p");
            message.className = "message-vide";
            message.textContent = "Aucune image importée";
            this.imageListTarget.appendChild(message);
            return;
        }

        this.images.forEach((item, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "categorie-fichier";
            button.dataset.action = "click->image-editor#selectImage";
            button.dataset.imageEditorIndexParam = index;
            if (index === this.activeIndex) button.classList.add("active");

            const thumbnail = document.createElement("img");
            thumbnail.className = "miniature-fichier";
            thumbnail.src = item.url;
            thumbnail.alt = "";

            const name = document.createElement("span");
            name.className = "nom-fichier";
            name.textContent = item.name;
            name.title = item.name;

            button.append(thumbnail, name);
            this.imageListTarget.appendChild(button);
        });
    }

    selectImage(event) {
        this.selectImageByIndex(event.params.index);
        this.renderImageList();
    }

    selectImageByIndex(index) {
        const item = this.images[index];
        if (!item) return;
        this.activeIndex = index;
        this.image = item.image;
        this.update();
    }

    update() {
        if (!this.image) return;
        this.drawImage();
        this.updateGrid();
    }

    drawImage() {
        const canvas = this.imageCanvasTarget;
        const context = canvas.getContext("2d");
        canvas.width = this.image.naturalWidth;
        canvas.height = this.image.naturalHeight;
        context.drawImage(this.image, 0, 0);

        if (this.blackWhiteTarget.checked) {
            const data = context.getImageData(0, 0, canvas.width, canvas.height);
            const pixels = data.data;

            for (let i = 0; i < pixels.length; i += 4) {
                const gray = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
                pixels[i] = gray;
                pixels[i + 1] = gray;
                pixels[i + 2] = gray;
            }
            context.putImageData(data, 0, 0);
        }
    }

    updateGrid() {
        const rows = parseInt(this.rowsTarget.value, 10);
        const seats = parseInt(this.seatsTarget.value, 10);

        if (!Number.isInteger(rows) || !Number.isInteger(seats) ||
            rows < 1 || seats < 1 || rows > 200 || seats > 200) return;

        const canvas = this.gridCanvasTarget;
        const context = canvas.getContext("2d");
        canvas.width = seats;
        canvas.height = rows;
        context.imageSmoothingEnabled = false;
        context.drawImage(this.imageCanvasTarget, 0, 0, seats, rows);
    }

    refreshQr() {
        const host = this.hostTarget.value.trim();
        const port = this.portTarget.value.trim();

        if (!host || !/^\\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
            this.qrTarget.hidden = true;
            return;
        }

        this.qrTarget.src = `/demo/qr?host=${encodeURIComponent(host)}&port=${encodeURIComponent(port)}&v=${Date.now()}`;
        this.qrTarget.hidden = false;
    }

    async publish() {
        if (!this.image || !this.gridCanvasTarget.width || !this.gridCanvasTarget.height) {
            this.publishStatusTarget.textContent = "Importe une image avant de diffuser.";
            return;
        }

        this.publishButtonTarget.disabled = true;
        this.publishStatusTarget.textContent = "Envoi en cours…";

        try {
            const response = await fetch("/demo/publish", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ image: this.gridCanvasTarget.toDataURL("image/png") })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Erreur pendant la diffusion.");

            this.publishStatusTarget.textContent = `Image diffusée · version ${result.revision}`;
        } catch (error) {
            this.publishStatusTarget.textContent = error.message;
        } finally {
            this.publishButtonTarget.disabled = false;
        }
    }

    disconnect() {
        this.images.forEach(item => URL.revokeObjectURL(item.url));
    }
}
