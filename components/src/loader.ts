import { LoaderUtils } from './loader-utils.js';
import { loadCSS } from './css-loader.js';
import { componentTable } from './component-table.js';
// @generated:imports begin
import { Icon } from '@/icon/icon.js';
import { FocusRing } from '@/focus-ring/focus-ring.js';
import { Avatar } from '@/avatar/avatar.js';
import { Badge } from '@/badge/badge.js';
import { Button } from '@/button/button/button.js';
import { IconButton } from '@/button/icon-button/icon-button.js';
import { LinkButton } from '@/button/link-button/link-button.js';
import { Fab } from '@/button/fab/fab.js';
import ButtonGroup from '@/button/button-group/button-group.js';
import { SegmentedButton } from '@/segmented-button/segmented-button.js';
import { SegmentedButtonGroup } from '@/segmented-button/segmented-button-group.js';
import { SplitButton } from '@/split-button/split-button.js';
import { FabMenu } from '@/fab-menu/fab-menu.js';
import { FabMenuItem } from '@/fab-menu/fab-menu-item.js';
import { DropdownButton } from '@/dropdown-button/dropdown-button.js';
import { Divider } from '@/divider/divider.js';
import { Elevation } from '@/elevation/elevation.js';
import { Ripple } from '@/ripple/ripple.js';
import { Accordion } from '@/accordion/accordion.js';
import { AccordionItem } from '@/accordion/accordion-item.js';
import { Tabs } from '@/tabs/tabs.js';
import { TabGroup } from '@/tabs/tab-group.js';
import { Tab } from '@/tabs/tab.js';
import { TabPanel } from '@/tabs/tab-panel.js';
import { Link } from '@/link/link.js';
import { Chip } from '@/chip/chip/chip.js';
import { ChipSet } from '@/chip/chip-set/chip-set.js';
import { Card } from '@/card/card.js';
import { CardContent } from '@/card/card-content.js';
import { Alert } from '@/alert/alert.js';
import { NotificationManager } from '@/notification-manager/notification-manager.js';
import { Tag } from '@/chip/tag/tag.js';
import { LinearProgress } from '@/progress/linear-progress/linear-progress.js';
import { CircularProgress } from '@/progress/circular-progress/circular-progress.js';
import { LoadingIndicator } from '@/loading-indicator/loading-indicator.js';
import { Skeleton } from '@/skeleton/skeleton.js';
import { Field } from '@/field/field.js';
import { Input } from '@/input/input.js';
import { PasswordField } from '@/password-field/password-field.js';
import { UrlField } from '@/url-field/url-field.js';
import { NumberField } from '@/number-field/number-field.js';
import { Textarea } from '@/textarea/textarea.js';
import { DatePicker } from '@/date-picker/date-picker.js';
import { TimePicker } from '@/time-picker/time-picker.js';
import { DateField } from '@/date-field/date-field.js';
import { DateRangeField } from '@/date-range-field/date-range-field.js';
import { TimeField } from '@/time-field/time-field.js';
import { DatetimeField } from '@/datetime-field/datetime-field.js';
import { Tooltip } from '@/tooltip/tooltip.js';
import { Popover } from '@/popover/popover.js';
import { PopoverContent } from '@/popover/popover-content.js';
import { Breadcrumb } from '@/breadcrumb/breadcrumb/breadcrumb.js';
import { BreadcrumbItem } from '@/breadcrumb/breadcrumb-item/breadcrumb-item.js';
import { Switch } from '@/switch/switch.js';
import { Checkbox } from '@/checkbox/checkbox.js';
import { Radio } from '@/radio/radio.js';
import { RadioGroup } from '@/radio/radio-group.js';
import { Menu } from '@/menu/menu/menu.js';
import { MenuItem } from '@/menu/menu-item/menu-item.js';
import { SubMenu } from '@/menu/sub-menu/sub-menu.js';
import { List } from '@/list/list.js';
import { ListItem } from '@/list/list-item.js';
import { Timeline } from '@/timeline/timeline.js';
import { TimelineItem } from '@/timeline/timeline-item.js';
import { Item } from '@/item/item.js';
import { Container } from '@/container/container.js';
import { Image } from '@/image/image.js';
import { Svg } from '@/svg/svg.js';
import { Slider } from '@/slider/slider.js';
import { ColorPicker } from '@/color-picker/color-picker.js';
import { ColorField } from '@/color-field/color-field.js';
import { Table } from '@/table/table.js';
import { Pagination } from '@/pagination/pagination.js';
import { Snackbar } from '@/snackbar/snackbar.js';
import { BottomSheet } from '@/bottom-sheet/bottom-sheet.js';
import { SideSheet } from '@/side-sheet/side-sheet.js';
import { Modal } from '@/modal/modal.js';
import { Select } from '@/select/select.js';
import { SelectOptionElement } from '@/select/option.js';
import { Listbox } from '@/listbox/listbox.js';
import { ListboxOption } from '@/listbox/listbox-option.js';
import { Search } from '@/search/search.js';
import { FilterBar } from '@/filter-bar/filter-bar.js';
import { PinInput } from '@/pin-input/pin-input.js';
import { FileUpload } from '@/file-upload/file-upload.js';
import { Stepper } from '@/stepper/stepper.js';
import { Step } from '@/stepper/step.js';
import { ConfirmDialog } from '@/confirm-dialog/confirm-dialog.js';
import { Tree } from '@/tree/tree.js';
import { TreeItem } from '@/tree/tree-item.js';
import { CheckboxGroup } from '@/checkbox-group/checkbox-group.js';
import { Fieldset } from '@/fieldset/fieldset.js';
import { Form } from '@/form/form.js';
import { PhoneField } from '@/phone-field/phone-field.js';
import { CurrencyField } from '@/currency-field/currency-field.js';
import { DescriptionList } from '@/description-list/description-list.js';
import { DescriptionItem } from '@/description-list/description-item.js';
import { Stat } from '@/stat/stat.js';
import { Sparkline } from '@/sparkline/sparkline.js';
import { TransferList } from '@/transfer-list/transfer-list.js';
import { StatusIndicator } from '@/status-indicator/status-indicator.js';
import { AppShell } from '@/app-shell/app-shell.js';
import { PageHeader } from '@/page-header/page-header.js';
import { ResizablePanels } from '@/resizable-panels/resizable-panels.js';
import { Panel } from '@/resizable-panels/panel.js';
import { Stack } from '@/stack/stack.js';
import { Grid } from '@/grid/grid.js';
import { AvatarGroup } from '@/avatar-group/avatar-group.js';
import { CopyButton } from '@/copy-button/copy-button.js';
import { CommandPalette } from '@/command-palette/command-palette.js';
import { WorkspaceSwitcher } from '@/workspace-switcher/workspace-switcher.js';
import { UserMenu } from '@/user-menu/user-menu.js';
import { Banner } from '@/banner/banner.js';
import { NotificationCenter } from '@/notification-center/notification-center.js';
import { Tour } from '@/tour/tour.js';
import { InlineEdit } from '@/inline-edit/inline-edit.js';
import { PasswordRules } from '@/password-rules/password-rules.js';
import { Rating } from '@/rating/rating.js';
import { SignaturePad } from '@/signature-pad/signature-pad.js';
import { MentionInput } from '@/mention-input/mention-input.js';
import { Kbd } from '@/kbd/kbd.js';
import { AiBadge } from '@/ai-badge/ai-badge.js';
import { TypingIndicator } from '@/typing-indicator/typing-indicator.js';
import { Citation } from '@/citation/citation.js';
import { ChatMessage } from '@/chat-message/chat-message.js';
import { ChatThread } from '@/chat-thread/chat-thread.js';
import { ChatEvent } from '@/chat-thread/chat-event.js';
import { AssistantSteps } from '@/assistant-steps/assistant-steps.js';
import { AssistantStep } from '@/assistant-steps/assistant-step.js';
import { DraftCard } from '@/draft-card/draft-card.js';
import { AssistantPanel } from '@/assistant-panel/assistant-panel.js';
import { AiSummary } from '@/ai-summary/ai-summary.js';
import { GenerativeView } from '@/generative-view/generative-view.js';
import { HoverCard } from '@/hover-card/hover-card.js';
import { GanttChart } from '@/gantt-chart/gantt-chart.js';
import { Kanban } from '@/kanban/kanban.js';
import { VirtualList } from '@/virtual-list/virtual-list.js';
import { JsonViewer } from '@/json-viewer/json-viewer.js';
import { DiffViewer } from '@/diff-viewer/diff-viewer.js';
import { AnchorNav } from '@/anchor-nav/anchor-nav.js';
import { ScrollArea } from '@/scroll-area/scroll-area.js';
import { PresenceIndicator } from '@/presence-indicator/presence-indicator.js';
import { Illustration } from '@/illustration/illustration.js';
import { RedvarsLoader } from '@/redvars-loader/redvars-loader.js';
import { RelativeTime } from '@/relative-time/relative-time.js';
import { Toolbar } from '@/toolbar/toolbar.js';
import { AppBar } from '@/app-bar/app-bar.js';
import { NavigationRail } from '@/navigation-rail/navigation-rail.js';
import { NavigationRailItem } from '@/navigation-rail/navigation-rail-item.js';
import { NavigationBar } from '@/navigation-bar/navigation-bar.js';
import { NavigationBarItem } from '@/navigation-bar/navigation-bar-item.js';
import { NavigationDrawer } from '@/navigation-drawer/navigation-drawer.js';
import { NavigationDrawerItem } from '@/navigation-drawer/navigation-drawer-item.js';
import { NavigationDrawerGroup } from '@/navigation-drawer/navigation-drawer-group.js';
import { SiteHeader } from '@/site-header/site-header.js';
import { SiteNavMenu } from '@/site-header/site-nav-menu.js';
import { SiteNavGroup } from '@/site-header/site-nav-group.js';
import { SiteNavLink } from '@/site-header/site-nav-link.js';
import { SiteFooter } from '@/site-footer/site-footer.js';
import { SiteFooterGroup } from '@/site-footer/site-footer-group.js';
import { Carousel } from '@/carousel/carousel.js';
import { Video } from '@/video/video.js';
import { Highlight } from '@/highlight/highlight.js';
// @generated:imports end

// Resolve the folder this script was served from. `new URL('.', …)` drops the file name and any
// query string, so `loader.js?styles` still yields `…/dist` (no trailing slash).
const distDirectory = new URL('.', import.meta.url).href.replace(/\/$/, '');

const url = new URL(import.meta.url);
const params = url.searchParams;

// Example: loader.js?styles also loads dist/assets/styles.css
const includeStyles = params.has('styles');

if (includeStyles) {
  await loadCSS(`${distDirectory}/assets/styles.css`);
}

// The components loader.js defines as soon as it runs. Every other tag in the component table
// loads from its own module when it first appears.
const eager: Record<string, unknown> = {
  // @generated:eager begin
  'wc-icon': Icon,
  'wc-focus-ring': FocusRing,
  'wc-avatar': Avatar,
  'wc-badge': Badge,
  'wc-button': Button,
  'wc-icon-button': IconButton,
  'wc-link-button': LinkButton,
  'wc-fab': Fab,
  'wc-button-group': ButtonGroup,
  'wc-segmented-button': SegmentedButton,
  'wc-segmented-button-group': SegmentedButtonGroup,
  'wc-split-button': SplitButton,
  'wc-fab-menu': FabMenu,
  'wc-fab-menu-item': FabMenuItem,
  'wc-dropdown-button': DropdownButton,
  'wc-divider': Divider,
  'wc-elevation': Elevation,
  'wc-ripple': Ripple,
  'wc-accordion': Accordion,
  'wc-accordion-item': AccordionItem,
  'wc-tabs': Tabs,
  'wc-tab-group': TabGroup,
  'wc-tab': Tab,
  'wc-tab-panel': TabPanel,
  'wc-link': Link,
  'wc-chip': Chip,
  'wc-chip-set': ChipSet,
  'wc-card': Card,
  'wc-card-content': CardContent,
  'wc-alert': Alert,
  'wc-notification-manager': NotificationManager,
  'wc-tag': Tag,
  'wc-linear-progress': LinearProgress,
  'wc-circular-progress': CircularProgress,
  'wc-loading-indicator': LoadingIndicator,
  'wc-skeleton': Skeleton,
  'wc-field': Field,
  'wc-input': Input,
  'wc-password-field': PasswordField,
  'wc-url-field': UrlField,
  'wc-number-field': NumberField,
  'wc-textarea': Textarea,
  'wc-date-picker': DatePicker,
  'wc-time-picker': TimePicker,
  'wc-date-field': DateField,
  'wc-date-range-field': DateRangeField,
  'wc-time-field': TimeField,
  'wc-datetime-field': DatetimeField,
  'wc-tooltip': Tooltip,
  'wc-popover': Popover,
  'wc-popover-content': PopoverContent,
  'wc-breadcrumb': Breadcrumb,
  'wc-breadcrumb-item': BreadcrumbItem,
  'wc-switch': Switch,
  'wc-checkbox': Checkbox,
  'wc-radio': Radio,
  'wc-radio-group': RadioGroup,
  'wc-menu': Menu,
  'wc-menu-item': MenuItem,
  'wc-sub-menu': SubMenu,
  'wc-list': List,
  'wc-list-item': ListItem,
  'wc-timeline': Timeline,
  'wc-timeline-item': TimelineItem,
  'wc-item': Item,
  'wc-container': Container,
  'wc-image': Image,
  'wc-svg': Svg,
  'wc-slider': Slider,
  'wc-color-picker': ColorPicker,
  'wc-color-field': ColorField,
  'wc-table': Table,
  'wc-pagination': Pagination,
  'wc-snackbar': Snackbar,
  'wc-bottom-sheet': BottomSheet,
  'wc-side-sheet': SideSheet,
  'wc-modal': Modal,
  'wc-select': Select,
  'wc-option': SelectOptionElement,
  'wc-listbox': Listbox,
  'wc-listbox-option': ListboxOption,
  'wc-search': Search,
  'wc-filter-bar': FilterBar,
  'wc-pin-input': PinInput,
  'wc-file-upload': FileUpload,
  'wc-stepper': Stepper,
  'wc-step': Step,
  'wc-confirm-dialog': ConfirmDialog,
  'wc-tree': Tree,
  'wc-tree-item': TreeItem,
  'wc-checkbox-group': CheckboxGroup,
  'wc-fieldset': Fieldset,
  'wc-form': Form,
  'wc-phone-field': PhoneField,
  'wc-currency-field': CurrencyField,
  'wc-description-list': DescriptionList,
  'wc-description-item': DescriptionItem,
  'wc-stat': Stat,
  'wc-sparkline': Sparkline,
  'wc-transfer-list': TransferList,
  'wc-status-indicator': StatusIndicator,
  'wc-app-shell': AppShell,
  'wc-page-header': PageHeader,
  'wc-resizable-panels': ResizablePanels,
  'wc-panel': Panel,
  'wc-stack': Stack,
  'wc-grid': Grid,
  'wc-avatar-group': AvatarGroup,
  'wc-copy-button': CopyButton,
  'wc-command-palette': CommandPalette,
  'wc-workspace-switcher': WorkspaceSwitcher,
  'wc-user-menu': UserMenu,
  'wc-banner': Banner,
  'wc-notification-center': NotificationCenter,
  'wc-tour': Tour,
  'wc-inline-edit': InlineEdit,
  'wc-password-rules': PasswordRules,
  'wc-rating': Rating,
  'wc-signature-pad': SignaturePad,
  'wc-mention-input': MentionInput,
  'wc-kbd': Kbd,
  'wc-ai-badge': AiBadge,
  'wc-typing-indicator': TypingIndicator,
  'wc-citation': Citation,
  'wc-chat-message': ChatMessage,
  'wc-chat-thread': ChatThread,
  'wc-chat-event': ChatEvent,
  'wc-assistant-steps': AssistantSteps,
  'wc-assistant-step': AssistantStep,
  'wc-draft-card': DraftCard,
  'wc-assistant-panel': AssistantPanel,
  'wc-ai-summary': AiSummary,
  'wc-generative-view': GenerativeView,
  'wc-hover-card': HoverCard,
  'wc-gantt-chart': GanttChart,
  'wc-kanban': Kanban,
  'wc-virtual-list': VirtualList,
  'wc-json-viewer': JsonViewer,
  'wc-diff-viewer': DiffViewer,
  'wc-anchor-nav': AnchorNav,
  'wc-scroll-area': ScrollArea,
  'wc-presence-indicator': PresenceIndicator,
  'wc-illustration': Illustration,
  'wc-redvars-loader': RedvarsLoader,
  'wc-relative-time': RelativeTime,
  'wc-toolbar': Toolbar,
  'wc-app-bar': AppBar,
  'wc-navigation-rail': NavigationRail,
  'wc-navigation-rail-item': NavigationRailItem,
  'wc-navigation-bar': NavigationBar,
  'wc-navigation-bar-item': NavigationBarItem,
  'wc-navigation-drawer': NavigationDrawer,
  'wc-navigation-drawer-item': NavigationDrawerItem,
  'wc-navigation-drawer-group': NavigationDrawerGroup,
  'wc-site-header': SiteHeader,
  'wc-site-nav-menu': SiteNavMenu,
  'wc-site-nav-group': SiteNavGroup,
  'wc-site-nav-link': SiteNavLink,
  'wc-site-footer': SiteFooter,
  'wc-site-footer-group': SiteFooterGroup,
  'wc-carousel': Carousel,
  'wc-video': Video,
  'wc-highlight': Highlight,
  // @generated:eager end
};

const loader = new LoaderUtils(
  LoaderUtils.configFromTable(componentTable, distDirectory, { eager }),
);

// Example: loader.js?no-shadow-watch leaves Element.prototype.attachShadow alone; the page then
// calls loadComponents(shadowRoot) for shadow roots it creates that contain Peacock components.
loader.start({ watchShadowRoots: !params.has('no-shadow-watch') });

/**
 * Loads the Peacock components in `root` (a shadow root, element or document) and those added to
 * it later. Only needed with `loader.js?no-shadow-watch`.
 */
export function loadComponents(root: Document | Element | ShadowRoot): void {
  loader.lazyLoadComponents(root);
}

/**
 * Resolves once every Peacock tag in `root` (default the document) and in the open shadow roots
 * inside it is defined, including the tags those components render.
 */
export function whenDefined(
  root: Document | Element | ShadowRoot = document,
): Promise<void> {
  return loader.whenDefined(root);
}

export * from './loader-exports.js';
