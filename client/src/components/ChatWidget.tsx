import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Chat,
  Channel,
  Window,
  ChannelHeader,
  MessageList,
  MessageComposer,
} from "stream-chat-react";
import { StreamChat, type Channel as StreamChannel } from "stream-chat";
import { MessageCircleIcon, XIcon } from "lucide-react";
import { apiRequest } from "../lib/api";
import { useAuth } from "../context/useAuth";
import { useChat } from "../context/useChat";

type GuestDetails = { fullName: string; email: string; phone: string };
type GuestSupportSession = {
  apiKey: string;
  token: string;
  userId: string;
  name: string;
  channelId: string;
};

const GUEST_DETAILS_KEY = "icomse:guest-chat-details";

function readGuestDetails(): GuestDetails {
  try {
    const saved = localStorage.getItem(GUEST_DETAILS_KEY);
    if (!saved) return { fullName: "", email: "", phone: "" };
    const details = JSON.parse(saved) as Partial<GuestDetails>;
    return {
      fullName: typeof details.fullName === "string" ? details.fullName : "",
      email: typeof details.email === "string" ? details.email : "",
      phone: typeof details.phone === "string" ? details.phone : "",
    };
  } catch {
    return { fullName: "", email: "", phone: "" };
  }
}

export default function ChatWidget() {
  const { user } = useAuth();
  const loggedInUserId = user?.id;
  const { client, channel, connecting, error, retry, unreadCount, markChatRead } = useChat();
  const [open, setOpen] = useState(false);
  const [inviteVisible, setInviteVisible] = useState(true);
  const [guestDetails, setGuestDetails] = useState(readGuestDetails);
  const [rememberGuestDetails, setRememberGuestDetails] = useState(
    () => Object.values(readGuestDetails()).some(Boolean),
  );
  const [guestClient, setGuestClient] = useState<StreamChat | null>(null);
  const [guestChannel, setGuestChannel] = useState<StreamChannel | null>(null);
  const [guestConnecting, setGuestConnecting] = useState(false);
  const [guestError, setGuestError] = useState("");
  const guestClientRef = useRef<StreamChat | null>(null);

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

  useEffect(
    () => () => {
      const activeGuestClient = guestClientRef.current;
      guestClientRef.current = null;
      if (activeGuestClient) void activeGuestClient.disconnectUser();
    },
    [],
  );

  useEffect(() => {
    if (!loggedInUserId || !guestClientRef.current) return;
    const activeGuestClient = guestClientRef.current;
    guestClientRef.current = null;
    void activeGuestClient.disconnectUser().then(
      () => {
        setGuestClient(null);
        setGuestChannel(null);
      },
      () => {
        setGuestClient(null);
        setGuestChannel(null);
      },
    );
  }, [loggedInUserId]);

  async function startGuestChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGuestConnecting(true);
    setGuestError("");

    let activeGuestClient: StreamChat | null = null;
    try {
      const session = (await apiRequest("/chat/guest-session", {
        method: "POST",
        body: {
          fullName: guestDetails.fullName.trim(),
          email: guestDetails.email.trim(),
          phone: guestDetails.phone.trim(),
        },
      })) as GuestSupportSession;

      activeGuestClient = new StreamChat(session.apiKey);
      guestClientRef.current = activeGuestClient;
      await activeGuestClient.connectUser(
        { id: session.userId, name: session.name },
        session.token,
      );
      const guestSupportChannel = activeGuestClient.channel(
        "messaging",
        session.channelId,
      );
      await guestSupportChannel.watch();
      setGuestClient(activeGuestClient);
      setGuestChannel(guestSupportChannel);

      try {
        if (rememberGuestDetails) {
          localStorage.setItem(
            GUEST_DETAILS_KEY,
            JSON.stringify({
              fullName: guestDetails.fullName.trim(),
              email: guestDetails.email.trim(),
              phone: guestDetails.phone.trim(),
            }),
          );
        } else {
          localStorage.removeItem(GUEST_DETAILS_KEY);
        }
      } catch {
        setGuestError("Chat started, but we couldn't save your preference.");
      }
    } catch (startError) {
      if (activeGuestClient) {
        guestClientRef.current = null;
        await activeGuestClient.disconnectUser().catch(() => undefined);
      }
      setGuestError(
        startError instanceof Error
          ? startError.message
          : "Could not start support chat. Please try again.",
      );
    } finally {
      setGuestConnecting(false);
    }
  }

  if (user?.role === "admin") return null;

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
            {user
              ? "Need help? Tap here to chat with ICOMSE Support."
              : "Hi there! Need help? Enter your details to chat with ICOMSE Support."}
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
          {!user && guestClient && guestChannel && guestError && (
            <p className="bg-amber-50 px-3 py-2 text-xs text-amber-900" role="status">
              {guestError}
            </p>
          )}
          {user ? (
            error && !channel ? (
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
            )
          ) : guestClient && guestChannel ? (
            <Chat client={guestClient} theme="str-chat__theme-light">
              <Channel channel={guestChannel}>
                <Window>
                  <ChannelHeader title="ICOMSE Support" />
                  <MessageList />
                  <MessageComposer />
                </Window>
              </Channel>
            </Chat>
          ) : (
            <form
              onSubmit={startGuestChat}
              className="flex h-full flex-col overflow-y-auto"
            >
              <div className="bg-brand-evergreen px-5 py-5 text-white">
                <p className="text-xl font-bold">Hi there! 👋</p>
                <p className="mt-2 text-sm text-white/90">
                  Welcome! Enter your details to chat with our support team.
                </p>
              </div>
              <div className="flex-1 space-y-4 p-5">
                <label className="block text-sm font-medium text-brand-charcoal">
                  Full name
                  <input
                    autoComplete="name"
                    required
                    maxLength={100}
                    value={guestDetails.fullName}
                    onChange={(event) =>
                      setGuestDetails((details) => ({
                        ...details,
                        fullName: event.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-brand-border px-3 py-2.5 outline-none focus:border-brand-evergreen focus:ring-2 focus:ring-brand-evergreen/15"
                  />
                </label>
                <label className="block text-sm font-medium text-brand-charcoal">
                  Email address
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={guestDetails.email}
                    onChange={(event) =>
                      setGuestDetails((details) => ({
                        ...details,
                        email: event.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-brand-border px-3 py-2.5 outline-none focus:border-brand-evergreen focus:ring-2 focus:ring-brand-evergreen/15"
                  />
                </label>
                <label className="block text-sm font-medium text-brand-charcoal">
                  Phone number
                  <input
                    type="tel"
                    autoComplete="tel"
                    required
                    maxLength={24}
                    value={guestDetails.phone}
                    onChange={(event) =>
                      setGuestDetails((details) => ({
                        ...details,
                        phone: event.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-brand-border px-3 py-2.5 outline-none focus:border-brand-evergreen focus:ring-2 focus:ring-brand-evergreen/15"
                  />
                </label>
                <label className="flex items-center gap-2 text-sm text-brand-charcoal">
                  <input
                    type="checkbox"
                    checked={rememberGuestDetails}
                    onChange={(event) =>
                      setRememberGuestDetails(event.target.checked)
                    }
                    className="size-4 accent-brand-evergreen"
                  />
                  Remember my details on this device
                </label>
                {guestError && (
                  <p className="text-sm text-red-700" role="alert">
                    {guestError}
                  </p>
                )}
              </div>
              <div className="border-t border-brand-border p-5">
                <button
                  type="submit"
                  disabled={guestConnecting}
                  className="w-full rounded-control bg-brand-evergreen px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-evergreen-strong disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {guestConnecting ? "Starting chat…" : "Start chat"}
                </button>
                <p className="mt-3 text-center text-xs text-brand-muted">
                  No account needed. Our team will see your contact details.
                </p>
              </div>
            </form>
          )}
        </div>
      )}
    </>
  );
}






