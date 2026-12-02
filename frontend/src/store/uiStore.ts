import { create } from "zustand";

interface UiState {
  activeNavTab: "all" | "groups";
  isNewChatModalOpen: boolean;
  newChatMode: "direct" | "group";
  isGroupInfoOpen: boolean;
  enterToSend: boolean;
  compactMessages: boolean;
  soundEnabled: boolean;

  setActiveNavTab: (tab: "all" | "groups") => void;
  openNewChatModal: (mode?: "direct" | "group") => void;
  closeNewChatModal: () => void;
  setGroupInfoOpen: (open: boolean) => void;
  setEnterToSend: (value: boolean) => void;
  setCompactMessages: (value: boolean) => void;
  setSoundEnabled: (value: boolean) => void;
  reset: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeNavTab: "all",
  isNewChatModalOpen: false,
  newChatMode: "direct",
  isGroupInfoOpen: false,
  enterToSend: true,
  compactMessages: false,
  soundEnabled: true,

  setActiveNavTab: (activeNavTab) => set({ activeNavTab }),
  openNewChatModal: (mode = "direct") =>
    set({ isNewChatModalOpen: true, newChatMode: mode }),
  closeNewChatModal: () => set({ isNewChatModalOpen: false }),
  setGroupInfoOpen: (isGroupInfoOpen) => set({ isGroupInfoOpen }),
  setEnterToSend: (enterToSend) => set({ enterToSend }),
  setCompactMessages: (compactMessages) => set({ compactMessages }),
  setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
  reset: () =>
    set({
      activeNavTab: "all",
      isNewChatModalOpen: false,
      newChatMode: "direct",
      isGroupInfoOpen: false,
    }),
}));
