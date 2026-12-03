import { Controller } from "@hotwired/stimulus";

export default class extends Controller {
    static targets = ["status", "grid", "gridInfo", "waiting", "row", "seat", "pixelCanvas", "pixelColor", "hex", "rgb"];

    connect() {
        this.revision = 0;
        this.currentImage = null;
        this.poll();
        this.polling = window.setInterval(() => this.poll(), 500);
    }

    disconnect() {
        window.clearInterval(this.polling);
    }

    async poll() {
        try {
            const response = await fetch(`/demo/state?since=${this.revision}`, { cache: "no-store" });
            if (!response.ok) throw new Error("Serveur indisponible");

            const state = await response.json();
            this.statusTarget.textContent = "Connecté à la régie";
            this.statusTarget.classList.add("is-online");

            if (state.unchanged) return;

            if (!state.published) {
                this.gridInfoTarget.textContent = "En attente de diffusion";
                return;
            }

            if (state.revision === this.revision) return;
            this.revision = state.revision;
            this.showImage(state);
        } catch (error) {
            this.statusTarget.textContent = "Reconnexion…";
            this.statusTarget.classList.remove("is-online");
        }
    }

    showImage(state) {
        const image = new Image();
        image.onload = () => {
            this.currentImage = image;
            this.gridTarget.src = state.image;
            this.gridTarget.hidden = false;
            this.waitingTarget.hidden = true;
            this.gridInfoTarget.textContent = `${state.columns} colonnes · ${state.rows} rangées · version ${state.revision}`;

            this.rowTarget.max = state.rows;
            this.seatTarget.max = state.columns;
            this.rowTarget.value = Math.min(parseInt(this.rowTarget.value, 10), state.rows);
            this.seatTarget.value = Math.min(parseInt(this.seatTarget.value, 10), state.columns);
            this.updatePixel();
        };
        image.src = state.image;
    }

    updatePixel() {
        if (!this.currentImage) return;

        const row = Math.max(1, Math.min(parseInt(this.rowTarget.value, 10) || 1, this.currentImage.height));
        const seat = Math.max(1, Math.min(parseInt(this.seatTarget.value, 10) || 1, this.currentImage.width));
        this.rowTarget.value = row;
        this.seatTarget.value = seat;

        const canvas = this.pixelCanvasTarget;
        canvas.width = this.currentImage.width;
        canvas.height = this.currentImage.height;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(this.currentImage, 0, 0);
        const pixel = context.getImageData(seat - 1, row - 1, 1, 1).data;
        const [red, green, blue] = pixel;
        const hex = "#" + [red, green, blue].map(value => value.toString(16).padStart(2, "0")).join("").toUpperCase();

        this.pixelColorTarget.style.backgroundColor = hex;
        this.hexTarget.textContent = hex;
        this.rgbTarget.textContent = `R ${red} · V ${green} · B ${blue} — rangée ${row}, place ${seat}`;
    }
}
