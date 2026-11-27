import { Button } from '../../ui/Kit';
import { Sheet } from '../../ui/Sheet';
import { FocusQuickActions } from './FocusQuickActions';

/** Shared by Today and Protect so both entries review the same native focus flow. */
export function FocusChooser({
  visible,
  onClose,
  onCustomize,
}: {
  visible: boolean;
  onClose: () => void;
  onCustomize: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      footer={
        <Button label="Close focus chooser" variant="text" onPress={onClose} />
      }
    >
      {visible && <FocusQuickActions onSelect={onCustomize} />}
    </Sheet>
  );
}
