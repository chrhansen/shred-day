import { fireEvent, render } from "@testing-library/react-native";
import { Alert, View as MockView } from "react-native";
import { PhotoViewer } from "../components/photo-viewer";
import { saveOriginal } from "../services/save-original";

jest.mock("../services/save-original", () => ({ saveOriginal: jest.fn() }));
jest.mock("../components/zoomable-photo", () => ({ ZoomablePhoto: () => null }));
jest.mock("react-native-gesture-handler", () => ({ GestureHandlerRootView: MockView }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));

const photos = ["a", "b"].map(id => ({ id, filename: id + ".jpg", full_url: "file:///" + id, preview_url: null }));
const button = "Download original photo";

test("downloads the selected photo and allows retry after a failed save", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.mocked(saveOriginal).mockRejectedValueOnce(new Error("offline")).mockResolvedValue("saved");
  const view = await render(<PhotoViewer ownerId="usr_1" photos={photos} initialIndex={1} onClose={jest.fn()} />);
  await fireEvent.press(view.getByLabelText(button));
  expect(saveOriginal).toHaveBeenCalledWith("usr_1", photos[1]);
  expect(alert).toHaveBeenCalledWith("Couldn't save original", expect.any(String));
  await fireEvent.press(view.getByLabelText("Show photo 1 of 2"));
  await fireEvent.press(view.getByLabelText(button));
  expect(saveOriginal).toHaveBeenLastCalledWith("usr_1", photos[0]);
  alert.mockRestore();
});

test("hides downloads on a public day", async () => {
  const view = await render(<PhotoViewer photos={photos} initialIndex={0} onClose={jest.fn()} />);
  expect(view.queryByLabelText(button)).toBeNull();
});
