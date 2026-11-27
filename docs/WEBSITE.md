# Putting Spiderbyte on a website (Pixel Streaming)

Unreal Engine 5 can't compile to run inside a browser. Instead, the game runs on a GPU server and **Pixel Streaming 2** sends it to the browser as low-latency WebRTC video, with keyboard, mouse, gamepad and touch input sent back. Players install nothing, and a MacBook Neo gets full-quality graphics because the server does all the rendering.

## What you need
* A cloud machine with an NVIDIA GPU, for example AWS `g5.xlarge`, Azure NV-series or a GPU provider such as Vast/Lambda. Expect roughly US$0.50–1.50 per hour **for each simultaneous player**.
* A domain name with HTTPS (WebRTC in browsers requires it).

## Steps
1. **Package** the game: in the editor, Platforms → Windows (or Linux) → Package Project, Shipping configuration.
2. **Get the signalling server and player page** from Epic's Pixel Streaming Infrastructure repository on GitHub (`EpicGamesExt/PixelStreamingInfrastructure`), on the branch matching your engine version. Follow its README to start the *Wilbur* signalling server.
3. **Launch the game** on the server, pointing it at the signalling server:
   ```
   Spiderbyte.exe -StreamServer -RenderOffscreen -PixelStreamingURL=ws://localhost:8888 -ResX=1920 -ResY=1080
   ```
   (The exact streaming flag names can change between engine versions; check the Pixel Streaming 2 docs for yours.)
4. **Serve `web/index.html`** as the site's home page, from the same web server as the Pixel Streaming player page, and set `STREAM_URL` in it to the player page's path.
5. **For more than one player**, run one game instance per player and add Epic's Matchmaker or a scaling solution (Epic lists several partner services in its docs).

## MacBook Neo on the website
The "MacBook Neo" button limits stream bitrate to save bandwidth and battery. The page picks it automatically on Macs reporting 8 GB of memory or less. Image quality stays at Ultra because the server renders it.
