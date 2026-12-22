import type { LucideIcon } from "lucide-react-native";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import ArrowUpRight from "lucide-react-native/icons/arrow-up-right";
import BookOpen from "lucide-react-native/icons/book-open";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import Camera from "lucide-react-native/icons/camera";
import ChartColumn from "lucide-react-native/icons/chart-column";
import Check from "lucide-react-native/icons/check";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ChevronsUpDown from "lucide-react-native/icons/chevrons-up-down";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import CircleCheck from "lucide-react-native/icons/circle-check";
import CircleHelp from "lucide-react-native/icons/circle-question-mark";
import Clock from "lucide-react-native/icons/clock";
import Copy from "lucide-react-native/icons/copy";
import Download from "lucide-react-native/icons/download";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import ExternalLink from "lucide-react-native/icons/external-link";
import Eye from "lucide-react-native/icons/eye";
import EyeOff from "lucide-react-native/icons/eye-off";
import Flame from "lucide-react-native/icons/flame";
import ImageIcon from "lucide-react-native/icons/image";
import ImageOff from "lucide-react-native/icons/image-off";
import Images from "lucide-react-native/icons/images";
import Info from "lucide-react-native/icons/info";
import Link from "lucide-react-native/icons/link";
import List from "lucide-react-native/icons/list";
import Lock from "lucide-react-native/icons/lock";
import LogIn from "lucide-react-native/icons/log-in";
import LogOut from "lucide-react-native/icons/log-out";
import Mail from "lucide-react-native/icons/mail";
import MapPin from "lucide-react-native/icons/map-pin";
import Mountain from "lucide-react-native/icons/mountain";
import Pencil from "lucide-react-native/icons/pencil";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Search from "lucide-react-native/icons/search";
import Settings from "lucide-react-native/icons/settings";
import Share from "lucide-react-native/icons/share";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import Tags from "lucide-react-native/icons/tags";
import Trash2 from "lucide-react-native/icons/trash";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import Unlink from "lucide-react-native/icons/unlink";
import User from "lucide-react-native/icons/user";
import UserPlus from "lucide-react-native/icons/user-plus";
import WifiOff from "lucide-react-native/icons/wifi-off";
import X from "lucide-react-native/icons/x";
import Svg, { Path } from "react-native-svg";
import type { ColorValue } from "react-native";
import { colors } from "../../theme";

const icons = {
  "arrow-left": ArrowLeft, "arrow-up-right": ArrowUpRight,
  book: BookOpen, "book-open": BookOpen, calendar: CalendarDays,
  camera: Camera, chart: ChartColumn, "bar-chart-2": ChartColumn,
  "chart-column": ChartColumn, check: Check, "chevron-down": ChevronDown,
  "chevron-left": ChevronLeft, "chevron-right": ChevronRight,
  "chevrons-up-down": ChevronsUpDown, alert: CircleAlert,
  "circle-alert": CircleAlert, "circle-check": CircleCheck,
  "check-circle": CircleCheck, help: CircleHelp, clock: Clock,
  copy: Copy, download: Download, more: Ellipsis, ellipsis: Ellipsis,
  external: ExternalLink, "external-link": ExternalLink,
  eye: Eye, "eye-off": EyeOff, flame: Flame, "image-off": ImageOff,
  image: ImageIcon, images: Images, info: Info, link: Link, "link-off": Unlink,
  list: List, lock: Lock, login: LogIn, logout: LogOut, mail: Mail,
  pin: MapPin, "map-pin": MapPin, mountain: Mountain, pencil: Pencil,
  plus: Plus, refresh: RefreshCw, "refresh-cw": RefreshCw,
  search: Search, settings: Settings, share: Share,
  sliders: SlidersHorizontal, tags: Tags, trash: Trash2,
  "trash-2": Trash2, triangle: TriangleAlert, "triangle-alert": TriangleAlert,
  unlink: Unlink, user: User, "user-plus": UserPlus,
  "wifi-off": WifiOff, x: X,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons | "ski";
export function Icon({ name, size = 20, color = colors.ink, strokeWidth = 1.75 }: {
  name: IconName; size?: number; color?: ColorValue; strokeWidth?: number;
}) {
  if (name === "ski") return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke={color} strokeWidth={strokeWidth} strokeLinecap="round"
      strokeLinejoin="round" accessible={false} accessibilityElementsHidden>
      <Path d="M7.5 2.5 4.6 19.8a1.6 1.6 0 0 0 3.1.6L10 3M15.5 2.5l-2.9 17.3a1.6 1.6 0 0 0 3.1.6L18 3" />
    </Svg>
  );
  const Component = icons[name];
  return <Component size={size} color={color} strokeWidth={strokeWidth}
    accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}
