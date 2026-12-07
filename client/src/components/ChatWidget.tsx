import { useCallback, useEffect, useState } from "react";
import {
  Chat,
  Channel,
  Window,
  ChannelHeader,
  MessageList,
  MessageComposer,
} from "stream-chat-react";
import { MessageCircleIcon, XIcon } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useChat } from "../context/useChat";

export default function ChatWidget() {
  const { user } = useAuth();
  const { client, channel, connecting, error, retry, unreadCount, markChatRead } = useChat();
  const [open, setOpen] = useState(false);
  const [inviteVisible, setInviteVisible] = useState(true);

  const openChat = useCallback(() => {
    setOpen(true);
    setInviteVisible(false);
    markChatRead();
  }, [markChatRead]);

  useEffect(() => {
    function handleOpenSupportChat() {
      openChat();
    }

    window.addEventListener(
      "jomu-mart:open-support-chat",
      handleOpenSupportChat,
    );

    return () => {
      window.removeEventListener(
        "jomu-mart:open-support-chat",
        handleOpenSupportChat,
      );
    };
  }, [openChat]);
  if (!user || user.role === "admin") return null;

  return (
    <>
      <button
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            openChat();
          }
        }}
        className="fixed bottom-5 right-5 z-40 size-14 rounded-full bg-black text-white flex items-center justify-center shadow-lg hover:bg-neutral-800 transition-colors"
        aria-label={open ? "Close support chat" : "Open help center chat"}
      >
        {open ? (
          <XIcon className="size-6" />
        ) : (
          <MessageCircleIcon className="size-6" />
        )}
        {!open && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-yellow text-[11px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {!open && inviteVisible && (
        <div className="fixed bottom-24 right-5 z-40 flex max-w-[min(22rem,calc(100vw-2.5rem))] items-start gap-2 rounded-2xl border border-brand-border bg-white px-4 py-3 shadow-xl">
          <button
            type="button"
            onClick={openChat}
            className="text-left text-sm leading-6 text-brand-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen"
            aria-label="Open ICOMSE support chat"
          >
            Hi there! Need help? Tap here to chat with ICOMSE Support.
          </button>
          <button
            type="button"
            onClick={() => setInviteVisible(false)}
            className="flex size-6 shrink-0 items-center justify-center rounded-full text-brand-muted transition hover:bg-brand-cream hover:text-brand-charcoal"
            aria-label="Dismiss chat reminder"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}

      {open && (
        <div
          className="jm-support-chat fixed bottom-24 right-5 z-40 w-[90vw] max-w-sm h-[70vh] max-h-[520px] border-2 border-black bg-white shadow-xl flex flex-col overflow-hidden"
        >
          {error && !channel ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-sm text-neutral-600">
                Support chat is unavailable right now.
              </p>
              <button
                onClick={retry}
                className="border-2 border-black px-4 py-2 text-xs font-bold uppercase tracking-wide hover:bg-black hover:text-white transition-colors"
              >
                Try again
              </button>
            </div>
          ) : connecting || !client || !channel ? (
            <div className="flex-1 flex items-center justify-center text-sm text-neutral-400">
              Connecting to support…
            </div>
          ) : (
            <Chat client={client} theme="str-chat__theme-light">
              <Channel channel={channel}>
                <Window>
                  <ChannelHeader title="ICOMSE Support" />
                  <MessageList />
                  <MessageComposer />
                </Window>
              </Channel>
            </Chat>
          )}
        </div>
      )}
    </>
  );
}






