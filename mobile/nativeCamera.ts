import { Alert, Linking, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

// Native camera bridge.
//
// The web app uses ordinary <input type="file" accept="image/*"> elements for
// nameplate, gauge, component and job photos. Inside the app, the script below
// intercepts taps on those inputs and asks the native side for photos instead.
// The native side shows "Take Photo / Choose from Library", runs the phone's
// real camera or photo library, shrinks the image, and hands it back. The
// script then fills the original input and fires its change event, so the web
// app handles it exactly as if the user had picked the file normally.
// Video inputs are left alone and use the WebView's built-in picker.

const MAX_EDGE = 1800; // px — plenty for AI reads of nameplates and gauges
const JPEG_QUALITY = 0.7;

export const INJECTED_BRIDGE = `
(function () {
  if (window.__mhvacrBridgeInstalled) return;
  window.__mhvacrBridgeInstalled = true;
  window.__MHVACR_NATIVE__ = true;
  try { localStorage.setItem("mhvacr_native_shell", "1"); } catch (e) {}

  var pending = null;

  document.addEventListener("click", function (e) {
    var el = e.target;
    if (!el || el.tagName !== "INPUT" || el.type !== "file") return;
    var accept = (el.getAttribute("accept") || "").toLowerCase();
    if (accept.indexOf("image") === -1 || accept.indexOf("video") !== -1) return;
    if (!window.ReactNativeWebView) return;
    e.preventDefault();
    e.stopPropagation();
    pending = el;
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: "pickImage",
      multiple: !!el.multiple,
      preferCamera: el.hasAttribute("capture")
    }));
  }, true);

  window.__mhvacrDeliverImages = function (items) {
    var el = pending;
    pending = null;
    if (!el || !items || !items.length) return;
    try {
      var dt = new DataTransfer();
      for (var i = 0; i < items.length; i++) {
        var bin = atob(items[i].base64);
        var bytes = new Uint8Array(bin.length);
        for (var j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
        dt.items.add(new File([bytes], items[i].name, { type: "image/jpeg" }));
      }
      el.files = dt.files;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } catch (err) {
      console.error("Native photo hand-off failed", err);
    }
  };
})();
true;
`;

type DeliveredImage = { name: string; base64: string };

async function shrink(asset: ImagePicker.ImagePickerAsset, index: number): Promise<DeliveredImage | null> {
  const ctx = ImageManipulator.manipulate(asset.uri);
  const w = asset.width || 0;
  const h = asset.height || 0;
  if (w > MAX_EDGE || h > MAX_EDGE) {
    ctx.resize(w >= h ? { width: MAX_EDGE } : { height: MAX_EDGE });
  }
  const rendered = await ctx.renderAsync();
  const saved = await rendered.saveAsync({ base64: true, compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  if (!saved.base64) return null;
  return { name: `photo-${Date.now()}-${index}.jpg`, base64: saved.base64 };
}

async function runPicker(source: "camera" | "library", multiple: boolean): Promise<DeliveredImage[]> {
  // Android's system photo picker needs no permission (and Play rejects apps that
  // ask for broad photo access without needing it), so only ask on iOS / for camera.
  const perm =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : Platform.OS === "android"
        ? { granted: true }
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!perm.granted) {
    Alert.alert(
      source === "camera" ? "Camera access is off" : "Photo access is off",
      "Turn it on in Settings to add photos to your service records.",
      [
        { text: "Not now", style: "cancel" },
        { text: "Open Settings", onPress: () => Linking.openSettings().catch(() => {}) },
      ]
    );
    return [];
  }

  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, exif: false };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: multiple, selectionLimit: multiple ? 10 : 1 });

  if (result.canceled || !result.assets?.length) return [];
  const out: DeliveredImage[] = [];
  for (let i = 0; i < result.assets.length; i++) {
    const img = await shrink(result.assets[i], i);
    if (img) out.push(img);
  }
  return out;
}

/** Shows the Take Photo / Choose from Library sheet and resolves with the chosen images (or []). */
export function pickImages(multiple: boolean): Promise<DeliveredImage[]> {
  return new Promise(resolve => {
    const go = (source: "camera" | "library") =>
      runPicker(source, multiple).then(resolve).catch(err => {
        console.warn("Photo picker failed", err);
        resolve([]);
      });

    Alert.alert(
      "Add photo",
      undefined,
      [
        { text: "Take Photo", onPress: () => go("camera") },
        { text: multiple ? "Choose from Library" : "Choose from Library", onPress: () => go("library") },
        { text: "Cancel", style: "cancel", onPress: () => resolve([]) },
      ],
      { cancelable: true, onDismiss: () => resolve([]) }
    );
  });
}

/** JavaScript to run in the page to hand the images back to the waiting input. */
export function deliverScript(images: DeliveredImage[]): string {
  return `window.__mhvacrDeliverImages && window.__mhvacrDeliverImages(${JSON.stringify(images)}); true;`;
}
