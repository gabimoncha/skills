# Mobile

React Native, Expo, iOS and Android. Score by cold start, time to interactive (TTI), dropped frames on the UI and JS threads, and peak memory. The frame budget is 16.7 ms at 60 Hz and 8.3 ms at 120 Hz.

## Measure release builds only

- Debug builds distort JS time, GC and startup. Use them to find a cause, never for a number you report.
- Use a physical low-end device when the user makes one available. A simulator borrows the computer's CPU, so label its numbers as relative.
- Keep the device, OS version, battery state and temperature the same between runs. Phones throttle when hot.
- Force-stop the app before each cold start. Test the first launch after install separately.

## Contract lock

- Screenshots of each hot screen in its loaded, loading, empty and error states, in light and dark mode and at a large text size.
- The accessibility tree, navigation results, deep links and the back action.
- API requests and the data stored on the device.
- Gestures and the end state of each animation.
- Behavior offline, and after the app returns from the background.

## Find where the time goes

| Question | Tool |
| --- | --- |
| Android FPS, CPU and memory over a flow | Flashlight: `flashlight test` repeats a scripted flow. Android only. |
| Android frame times | `adb shell dumpsys gfxinfo <package>`. Reset it before the flow. It covers native frames, not the JS thread. |
| Android startup | `adb shell am start -S -W` gives time to first display. Call `reportFullyDrawn()` for time to usable. |
| Android regression test | Macrobenchmark, on a physical device with a non-debuggable build |
| What every thread did | Perfetto on Android, or Instruments System Trace on iOS |
| iOS CPU, memory, frames, launch | Instruments templates Time Profiler, Allocations, Animation Hitches (replaces Core Animation) and App Launch. `xcrun xctrace` records them from a script. |
| JS CPU in a release build | `react-native-release-profiler`, which writes a Hermes profile |
| JS heap, renders, JS timeline | React Native DevTools: Memory, Profiler and Performance panels. Development builds only. |
| Render count and duration in CI | Reassure. It runs components in Jest on Node, so it catches render regressions and says nothing about the device. |
| JS bundle contents | Expo Atlas, or `source-map-explorer` on the Metro bundle and source map. It needs the JS bundle, so export without Hermes bytecode. |

## Symptoms and fixes

| Symptom | Look for | Fix |
| --- | --- | --- |
| Slow cold start | Native SDKs initialized at launch, imports with side effects, serial storage reads and requests before the first screen | Defer SDKs, load screens lazily, inline requires, read only what the first screen shows |
| Slow start, large bundle | JS shipped without Hermes bytecode, duplicate packages, whole icon or locale sets | Hermes, remove or replace packages, subset the assets |
| JS thread drops frames, UI thread is fine | Re-renders, large JSON, work in scroll handlers | Narrow the state subscriptions, move work off the render path, run animation and gesture code in Reanimated worklets |
| UI thread drops frames, JS thread is fine | Deep view trees, shadows, blur, clipping, oversized images | Flatten the tree, pre-render the effect, resize the images |
| Worklet animation still stutters | A call back to JS on each frame, layout properties animated | Stay on the UI thread, animate transform and opacity |
| Blank cells or jank in a list | Heavy rows, unstable keys, a `ScrollView` over many items | FlashList or LegendList, light rows, stable item types. FlashList 2 needs the New Architecture. |
| Many small native calls | Chatty bridge calls on the old architecture, JSI calls in a loop on the new one | Batch them, pass one buffer, move the loop to native |
| Slow or flashing images | Full-size decode, no disk cache | Request the display size, cached image component, prefetch the next screen |
| Memory grows, or GC pauses | Listeners and timers kept after unmount, unbounded caches, retained images | Clean up, bound the caches, reuse buffers |

List recycling keeps component state. Check that a recycled row never shows the previous row's data.

## Usually needs approval

Turning on the New Architecture, upgrading React Native or the Expo SDK, replacing the list, image or navigation library, and any new native module, because users need a new store build.
