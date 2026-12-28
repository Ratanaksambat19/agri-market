import type { ComponentType } from "react";
import { ButtonGallery } from "./Button";
import { CardGallery } from "./Card";
import { CheckRowGallery } from "./CheckRow";
import { ChipGallery } from "./Chip";
import { ChoiceCardGallery } from "./ChoiceCard";
import { ConfirmSheetGallery } from "./ConfirmSheet";
import { FieldErrorGallery } from "./FieldError";
import { IconsGallery } from "./Icons";
import { ItemRowGallery } from "./ItemRow";
import { MessageGallery } from "./Message";
import { NoticeGallery } from "./Notice";
import { NumberFieldGallery } from "./NumberField";
import { OfflineBarGallery } from "./OfflineBar";
import { OptionButtonsGallery } from "./OptionButtons";
import { PhotoPickerGallery } from "./PhotoPicker";
import { ProductPictureGallery } from "./ProductPicture";
import { ProgressBarGallery } from "./ProgressBar";
import { PullToRefreshGallery } from "./PullToRefresh";
import { QrScannerGallery } from "./QrScanner";
import { QueryStateGallery } from "./QueryState";
import { RichTextGallery } from "./RichText";
import { ScreenLayoutGallery } from "./ScreenLayout";
import { SearchFieldGallery } from "./SearchField";
import { SegmentedTabsGallery } from "./SegmentedTabs";
import { SelectFieldGallery } from "./SelectField";
import { SheetGallery } from "./Sheet";
import { SkeletonGallery } from "./Skeleton";
import { StatusChipGallery } from "./StatusChip";
import { TabBarGallery } from "./TabBar";
import { TextFieldGallery } from "./TextField";
import { ToastGallery } from "./Toast";
import { UseKeyboardGallery } from "./useKeyboard";

/**
 * Every shared component in all of its states, for /dev/ui in the staff app.
 *
 * Show one at a time: ScreenLayout has its own <main>. The page's CSS file also needs a line with
 * @source for this folder, because base.css only looks in src. Photos need public/products.
 */
export const gallery: { name: string; Gallery: ComponentType }[] = [
  { name: "Button", Gallery: ButtonGallery },
  { name: "Card", Gallery: CardGallery },
  { name: "CheckRow", Gallery: CheckRowGallery },
  { name: "Chip", Gallery: ChipGallery },
  { name: "ChoiceCard", Gallery: ChoiceCardGallery },
  { name: "ConfirmSheet", Gallery: ConfirmSheetGallery },
  { name: "FieldError", Gallery: FieldErrorGallery },
  { name: "Icons", Gallery: IconsGallery },
  { name: "ItemRow", Gallery: ItemRowGallery },
  { name: "Message", Gallery: MessageGallery },
  { name: "Notice", Gallery: NoticeGallery },
  { name: "NumberField", Gallery: NumberFieldGallery },
  { name: "OfflineBar", Gallery: OfflineBarGallery },
  { name: "OptionButtons", Gallery: OptionButtonsGallery },
  { name: "PhotoPicker", Gallery: PhotoPickerGallery },
  { name: "ProductPicture", Gallery: ProductPictureGallery },
  { name: "ProgressBar", Gallery: ProgressBarGallery },
  { name: "PullToRefresh", Gallery: PullToRefreshGallery },
  { name: "QrScanner", Gallery: QrScannerGallery },
  { name: "QueryState", Gallery: QueryStateGallery },
  { name: "RichText", Gallery: RichTextGallery },
  { name: "ScreenLayout", Gallery: ScreenLayoutGallery },
  { name: "SearchField", Gallery: SearchFieldGallery },
  { name: "SegmentedTabs", Gallery: SegmentedTabsGallery },
  { name: "SelectField", Gallery: SelectFieldGallery },
  { name: "Sheet", Gallery: SheetGallery },
  { name: "Skeleton", Gallery: SkeletonGallery },
  { name: "StatusChip", Gallery: StatusChipGallery },
  { name: "TabBar", Gallery: TabBarGallery },
  { name: "TextField", Gallery: TextFieldGallery },
  { name: "Toast", Gallery: ToastGallery },
  { name: "useKeyboard", Gallery: UseKeyboardGallery },
];
