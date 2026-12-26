UNION CERAMIC VILLA
Palm Court | Live 3D

ગુજરાતી

1. ZIP પર Extract All કરો. અંદરની ફાઇલો અને ફોલ્ડર સાથે રાખો.
2. Windows પર Start Villa.cmd ખોલો. ટૂર ચાલતી હોય ત્યાં સુધી તેની વિન્ડો ખુલ્લી રાખો.
3. જો બ્રાઉઝરમાં Choose assets folder દેખાય તો આ જ ફોલ્ડરની અંદરનું assets પસંદ કરો.
   આ રીતે Chrome અથવા Edge માં index.html ખોલીને પણ ચલાવી શકાય છે.
   પસંદ કરેલી ફાઇલો તમારા ડિવાઇસ પર જ રહે છે. ઇન્ટરનેટની જરૂર નથી.
4. Short Tour (9 સ્ટોપ) અથવા Long Tour (23 સ્ટોપ) પસંદ કરીને ▶ દબાવો.
   ચાલવા માટે સ્ક્રોલ કરો. દિશા બદલવા ડ્રૅગ કરો. રૂમ બદલવા નીચે રૂમના નામ પર ક્લિક કરો.
5. Change tiles ખોલો, સપાટી પસંદ કરો અને ટાઇલ પર ક્લિક કરો.
   ટાઇલ ફેરવવા Rotate 90° અને મૂળ ટાઇલ માટે Original finish દબાવો.

DESKTOP

Extract the complete ZIP first. Use a current WebGL 2 browser with hardware acceleration.
On Windows, double-click Start Villa.cmd. With Node.js installed, it starts the local viewer
and opens the browser. Close the command window to stop the viewer.
Without Node.js, open index.html in Chrome or Edge and select the included assets folder
when prompted. The browser may call this an upload. All reading happens on your device.

CONTROLS

Choose Short Tour (9 stops) or Long Tour (23 stops), then press Play or Pause.
Scroll or swipe to travel. Drag to look around. Click the room name to jump to another stop.
At the balcony, pressing Play walks back to the entrance. Use Home or End to travel to either end.
Select a surface directly or use Change tiles. On phones, swipe along the tile row for more designs.
Use Rotate 90° to turn an applied tile or Original finish to reset the selected surface.
The options menu switches lighting, compares original tiles and saves a room image.
Your tile choices are stored in this browser when local storage is enabled.

LOADING

The opening screen shows the Union Ceramic logo, “Great things take time.”
and a progress bar.
The opening bar reaches 100% when the first view is ready with the furnished
ground floor, kitchen, pool, upper structure, lighting, reflections and saved
tiles. This is the 50% milestone for the full tour.

Once you move, the player sharpens the wall prints and adds surface detail.
It prepares rooms one stop ahead in the direction of travel. Both tours load
the family lounge with the stairs because it is visible from the landing.
The Short Tour prepares the balcony from the primary bathroom and leaves the
skipped bedroom interiors until you reach the balcony. A shared room link
opens that furnished room. Refreshing the web page from any room restarts
the Short Tour at the entrance garden (#avenue). If you outrun a download
the camera waits at the last furnished view.

Selecting a tile starts a short ripple using the catalogue preview. The full
print sharpens in place as it loads. Fast changes keep the latest selection.
The ripple is skipped when reduced motion is enabled.

The web player streams compressed copies of the villa models when the browser
supports gzip decompression. It falls back to the original GLBs if needed.
The offline folder picker can use these same packs. The original model
exports remain intact. The packs omit fully enclosed triangles and store
matching opposite sides of opaque car parts as double-sided surfaces.
Editable wall panels keep their face IDs for previously saved tile choices.
Compact devices also use smaller copies of selected images at the same
resolution as the original viewer's resize step. The tile catalogue is unchanged.

HOSTING AND EDITING

Serve index.html, villa.css, brand/, js/ and assets/ together from the same folder.
Keep the licenses/ notices with any distribution. No dependency installation or build is
needed to run the villa. The launcher and serve.cjs are for desktop use only.
To preview edits, run node serve.cjs and open the local address it prints.

The website and the extracted folder both run the bundled player in js/offline.js.
This keeps the tour modules together when the website is updated.
The player uses villa.glb for the ground floor, planting.glb for the landscape
and villa-shell.glb for the upper structure. The other room models are generated
from villa-upper.glb. Keep both original exports. After changing them, check the
room assignments in tools/split-levels.mjs and regenerate the models and print lists.
    npm ci --prefix tools
    node tools/split-levels.mjs
    node tools/test-tour-loading.mjs
After changing the models or textures, regenerate the download variants and
verify them before bundling the player. Use the tools dependencies above.
    node tools/build-compact.mjs
    node tools/test-compact.mjs
The geometry pass runs only at build time. It checks closed solid boundaries,
both camera routes and the reflection planes. After changing the camera
paths, probe locations or mirrors, rebuild the packs and check the views.
Keep assets/models/compact/ and js/palm-compact.js together. Serve the .gz
files as application/gzip. The browser player handles decompression.
js/engine.js includes Three.js, GLTFLoader, Reflector and MeshoptDecoder.
After editing the player modules, rebuild js/offline.js with a locally installed
esbuild CLI from the villa folder before previewing or deploying.
    esbuild js/palm-live.js --bundle --format=iife --outfile=js/offline.js --banner:js="// Local-file player generated from palm-live.js and its imports."
