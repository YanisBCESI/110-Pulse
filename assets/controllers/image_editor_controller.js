import { Controller } from "@hotwired/stimulus";

export default class extends Controller {
    static targets = [
        "imageCanvas",
        "gridCanvas",
        "rows",
        "seats",
        "blackWhite",
        "imageList"
    ];

    connect() {
        this.images = [];
        this.image = null;
        this.activeIndex = -1;
    }

    imageSelected(event) {
        const file = event.detail.file;

        if (!file || !file.type.startsWith("image/")) return;

        const url = URL.createObjectURL(file);
        const image = new Image();

        image.onload = () => {
            const index = this.images.length;

            this.images.push({
                name: file.name,
                url: url,
                image: image
            });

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

            if (index === this.activeIndex) {
                button.classList.add("active");
            }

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
        const ctx = canvas.getContext("2d");

        canvas.width = this.image.naturalWidth;
        canvas.height = this.image.naturalHeight;

        ctx.drawImage(this.image, 0, 0);

        if (this.blackWhiteTarget.checked) {
            const data = ctx.getImageData(
                0, 0, canvas.width, canvas.height
            );

            const pixels = data.data;

            for (let i = 0; i < pixels.length; i += 4) {
                const gray =
                    0.299 * pixels[i] +
                    0.587 * pixels[i + 1] +
                    0.114 * pixels[i + 2];

                pixels[i] = gray;
                pixels[i + 1] = gray;
                pixels[i + 2] = gray;
            }

            ctx.putImageData(data, 0, 0);
        }
    }

    updateGrid() {
        const rows = parseInt(this.rowsTarget.value, 10);
        const seats = parseInt(this.seatsTarget.value, 10);

        if (
            !Number.isInteger(rows) ||
            !Number.isInteger(seats) ||
            rows < 1 ||
            seats < 1
        ) {
            return;
        }

        const canvas = this.gridCanvasTarget;
        const ctx = canvas.getContext("2d");

        canvas.width = seats;
        canvas.height = rows;

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
            this.imageCanvasTarget,
            0, 0, seats, rows
        );
    }

    disconnect() {
        this.images.forEach(item => URL.revokeObjectURL(item.url));
    }
}