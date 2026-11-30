/**
 * ModalContext - Global Notification & Confirmation Modal Manager
 * Allows any screen or component to trigger clean, high-end dialogs
 * with 1 line of code without native Alert.alert.
 */
import React, { createContext, useContext, useState } from 'react';
import { CustomModal, ModalType } from '../components/CustomModal';

export interface ShowModalOptions {
  type?: ModalType;
  title: string;
  message: string;
  primaryText?: string;
  onPrimaryPress?: () => void;
  secondaryText?: string;
  onSecondaryPress?: () => void;
}

interface ModalContextType {
  showModal: (options: ShowModalOptions) => void;
  showSuccess: (title: string, message: string, primaryText?: string, onPrimaryPress?: () => void) => void;
  showError: (title: string, message: string, primaryText?: string) => void;
  showWarning: (title: string, message: string, primaryText?: string) => void;
  showCartAlert: (productName: string, onViewCart?: () => void) => void;
  showConfirm: (
    title: string,
    message: string,
    onConfirm: () => void,
    confirmText?: string,
    cancelText?: string,
    isDestructive?: boolean
  ) => void;
  hideModal: () => void;
}

const ModalContext = createContext<ModalContextType | undefined>(undefined);

export const ModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [modalState, setModalState] = useState<ShowModalOptions & { visible: boolean }>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
  });

  const showModal = (options: ShowModalOptions) => {
    setModalState({
      ...options,
      visible: true,
    });
  };

  const hideModal = () => {
    setModalState((prev) => ({ ...prev, visible: false }));
  };

  const showSuccess = (
    title: string,
    message: string,
    primaryText = 'Awesome',
    onPrimaryPress?: () => void
  ) => {
    showModal({
      type: 'success',
      title,
      message,
      primaryText,
      onPrimaryPress: () => {
        hideModal();
        if (onPrimaryPress) onPrimaryPress();
      },
    });
  };

  const showError = (title: string, message: string, primaryText = 'Understood') => {
    showModal({
      type: 'danger',
      title,
      message,
      primaryText,
      onPrimaryPress: hideModal,
    });
  };

  const showWarning = (title: string, message: string, primaryText = 'OK') => {
    showModal({
      type: 'warning',
      title,
      message,
      primaryText,
      onPrimaryPress: hideModal,
    });
  };

  const showCartAlert = (productName: string, onViewCart?: () => void) => {
    showModal({
      type: 'cart',
      title: 'Added to Cart',
      message: `${productName} has been successfully added to your shopping cart.`,
      primaryText: 'View Cart',
      onPrimaryPress: () => {
        hideModal();
        if (onViewCart) onViewCart();
      },
      secondaryText: 'Keep Shopping',
      onSecondaryPress: hideModal,
    });
  };

  const showConfirm = (
    title: string,
    message: string,
    onConfirm: () => void,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    isDestructive = false
  ) => {
    showModal({
      type: isDestructive ? 'danger' : 'warning',
      title,
      message,
      primaryText: confirmText,
      onPrimaryPress: () => {
        hideModal();
        onConfirm();
      },
      secondaryText: cancelText,
      onSecondaryPress: hideModal,
    });
  };

  return (
    <ModalContext.Provider
      value={{
        showModal,
        showSuccess,
        showError,
        showWarning,
        showCartAlert,
        showConfirm,
        hideModal,
      }}
    >
      {children}
      <CustomModal
        visible={modalState.visible}
        type={modalState.type}
        title={modalState.title}
        message={modalState.message}
        primaryText={modalState.primaryText}
        onPrimaryPress={modalState.onPrimaryPress}
        secondaryText={modalState.secondaryText}
        onSecondaryPress={modalState.onSecondaryPress}
        onClose={hideModal}
      />
    </ModalContext.Provider>
  );
};

export const useModal = () => {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error('useModal must be used within a ModalProvider');
  }
  return context;
};

export default ModalContext;
