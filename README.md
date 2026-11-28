# The Domesday Book

A browser-based calculator for the population, settlements, and trades of a fictional medieval realm. Brandon Blackmoor wrote the calculator based on [Medieval Demographics Made Easy](https://damnelfpress.wordpress.com/wp-content/uploads/2018/11/medieval-demographics-made-easy.pdf) by S. John Ross.

## Install

1. Copy the entire `meddemog` directory to your static web server. Keep `index.html`, `_fonts`, `_libraries`, `_styles`, and `images` together. The directory can be renamed or placed in a subdirectory.
2. Open `index.html` in a browser with JavaScript enabled. You can use the directory URL if your server serves `index.html` by default.

The calculator runs in the browser. All required scripts, styles, fonts, and images are included. It requires no PHP, database, API keys, or build step. RPG Library navigation appears when the hostname is `rpglibrary.org` or `www.rpglibrary.org`.

To test locally, run `python3 -m http.server --bind 127.0.0.1 8000` from the parent directory and open <http://127.0.0.1:8000/meddemog/>.

See [The Domesday Book on RPG Library](https://www.rpglibrary.org/index.php?title=The_Domesday_Book) for usage instructions. The bundled EB Garamond font license is in [`_fonts/OFL.txt`](_fonts/OFL.txt).
