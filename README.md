# Forma Signal Studio

Forma shows how your eyebrows, eyes and jaw move during interview practice. Start with the simulated demo or choose **Start camera** to track one face. Camera mode requests video only. Frames stay in your browser and the app does not save them.

![Forma showing a rotating face mesh and ten seconds of simulated readings](dashboard.png)

To run the release download, extract **Source code (zip)** from the GitHub release, open a terminal in the extracted folder and run `python3 -m http.server 8765 --bind 127.0.0.1`. Open http://127.0.0.1:8765/ in Chromium.

Use Tab to reach the controls and Space to activate a focused button. The demo starts paused when reduced motion is enabled. Readings describe movement and sound. They cannot establish whether someone is telling the truth.

## Run the preview

From a terminal with Git and Python 3 installed, run

```sh
git clone https://github.com/ismail-lsdevmain/forma-signal-studio.git
cd forma-signal-studio
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [localhost:8765](http://localhost:8765). On Windows, use `py` in place of `python3`.

Pause the demo to inspect the last ten seconds. Restart restores the original data window and keeps the current pause setting. If your device requests reduced motion, the demo starts paused.

## Camera mode

Use localhost or HTTPS and allow camera access when prompted. The first start loads MediaPipe from the local server. **Stop camera** releases video and returns to the demo if the microphone is off. If permission is denied, the demo stays available. Change the camera permission in your browser's site settings to retry.

The live mesh shows 478 landmarks. The three charts show inner brow raise, average left and right eye closure, and jaw opening. These are model scores scaled to 0–100. Missing faces leave gaps. The readings cannot establish honesty or intent.

The demo uses a rotating 468-point reference mesh and independently simulated signals. Starting the microphone hides the simulated readings.

## Microphone

Choose **Start microphone** on HTTPS or localhost. The microphone works alone or alongside the camera. Each stop button releases only its own device. **Back to demo** releases both. Audio is analyzed locally without recording or playing it through your speakers.

Hold a vowel and change your pitch. The app estimates pitch from 70 to 420 Hz by finding repeating patterns in the waveform. RMS measures the signal level relative to digital full scale. It depends on microphone gain and is not a sound pressure measurement. A dash means the level is too low or the estimator found no reliable pitch. Background noise and overlapping speakers can cause errors.

## Local video

**Open video** plays a browser-supported file from your device and releases any active camera or microphone. Nothing is uploaded. Audio plays through the speakers unless muted. Mute only affects playback, so you can still inspect the pitch and RMS charts. Use recordings you have permission to analyze.

Pause to inspect a frame, drag the position slider to seek, or replay after the clip ends. Seeking clears the chart history. **Close video** releases the file and restores the demo. The slider requires a finite video duration.

The charts show up to ten seconds of recent samples. Microphone mode shows pitch and RMS, camera mode shows facial movement, and combining the devices shows both. Local video uses playback time and samples while the tab is visible. It does not analyze every frame.

**Export CSV (10s)** saves up to ten seconds of recent readings locally. Export before seeking, restarting or switching inputs because these can clear the buffer. Each row includes elapsed seconds, pitch in Hz, three facial movement scores in percent, RMS and the input source. Empty cells indicate unavailable readings. The file contains no audio, images or original filenames.

## Checks

Run `node tests/signals.test.mjs` to check synthetic tones, quiet audio and silence at 44.1, 48 and 96 kHz.

In a Python virtual environment with Playwright and Chromium installed, run
`python tests/camera.py` from the repository root. The test uses a synthetic camera with no face. For the detection check, run `python tests/camera.py path/to/face.y4m` with a YUV4MPEG2 video showing one face. Both runs check demo playback, a simulated 220 Hz microphone, independent device shutdown, permission denial, cancellation and mobile layout.

To include playback checks, run `python tests/camera.py path/to/face.y4m path/to/clip.webm`. The second file should show one face for six seconds with a continuous 220 Hz tone. This checks file analysis, pause, seek, mute, replay and recovery from an invalid file.

## Performance

Run `node tests/benchmark.mjs` to time pitch and RMS calculation on 2,048 samples at 48 kHz. Each tone gets 50 warmup calls and 500 measured calls. One Linux cloud run with Node 24.22.3 produced these timings.

| Input | Median (ms) | 95th percentile (ms) |
| --- | ---: | ---: |
| 80 Hz | 1.152 | 1.425 |
| 220 Hz | 0.423 | 0.557 |
| 440 Hz (rejected) | 0.216 | 0.317 |

These timings exclude camera inference, rendering and device latency. Results vary by hardware and runtime.

## Bundled files

The app uses [MediaPipe Tasks Vision 0.10.14](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.14), the [Face Landmarker float16 model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) and the [canonical face mesh](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj). See the [MediaPipe license](LICENSE-mediapipe).
