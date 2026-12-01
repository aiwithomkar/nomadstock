import React, { useEffect } from 'react';

export type NotificationType = 'success' | 'error' | 'info' | 'warning';

export interface NotificationData {
  type: NotificationType;
  title: string;
  message?: string;
}

interface NotificationProps {
  notification: NotificationData | null;
  onClose: () => void;
}

const config: Record<NotificationType, { icon: string; bg: string; border: string; title: string; accent: string; iconBg: string }> = {
  success: {
    icon: '✓',
    bg: 'bg-white',
    border: 'border-emerald-200',
    title: 'text-emerald-700',
    accent: 'bg-emerald-500',
    iconBg: 'bg-emerald-100 text-emerald-600',
  },
  error: {
    icon: '✕',
    bg: 'bg-white',
    border: 'border-red-200',
    title: 'text-red-700',
    accent: 'bg-red-500',
    iconBg: 'bg-red-100 text-red-600',
  },
  warning: {
    icon: '!',
    bg: 'bg-white',
    border: 'border-amber-200',
    title: 'text-amber-700',
    accent: 'bg-amber-500',
    iconBg: 'bg-amber-100 text-amber-600',
  },
  info: {
    icon: 'i',
    bg: 'bg-white',
    border: 'border-blue-200',
    title: 'text-blue-700',
    accent: 'bg-blue-500',
    iconBg: 'bg-blue-100 text-blue-600',
  },
};

const Notification: React.FC<NotificationProps> = ({ notification, onClose }) => {
  // Success and info show as modals, error shows as toast
  const isModal = notification && (notification.type === 'success' || notification.type === 'info' || notification.type === 'warning');
  const isToast = notification && notification.type === 'error';

  // Auto-close toast after 4 seconds
  useEffect(() => {
    if (!isToast) return;
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [isToast, onClose]);

  if (!notification) return null;

  const c = config[notification.type];

  // Modal version for success/info/warning
  if (isModal) {
    return (
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[999] flex items-center justify-center p-4 animate-in fade-in duration-200">
        <div className={`${c.bg} border ${c.border} rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300`}>
          {/* Accent bar */}
          <div className={`h-1 ${c.accent}`} />

          <div className="p-6 sm:p-8">
            {/* Icon + Title */}
            <div className="flex items-start gap-4 mb-4">
              <div className={`w-12 h-12 rounded-xl ${c.iconBg} flex items-center justify-center shrink-0 font-black text-2xl`}>
                {c.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`font-black text-lg sm:text-xl ${c.title}`}>{notification.title}</p>
              </div>
            </div>

            {/* Message */}
            {notification.message && (
              <p className="text-sm text-gray-600 leading-relaxed mb-6 ml-16">{notification.message}</p>
            )}

            {/* OK Button */}
            <button
              onClick={onClose}
              className={`w-full px-6 py-3 rounded-lg font-black text-white transition-all active:scale-[0.98] text-sm sm:text-base ${c.accent} hover:opacity-90`}
            >
              OK
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Toast version for errors
  return (
    <div className="fixed top-6 right-6 z-[999] animate-in slide-in-from-top-2 fade-in duration-300 max-w-sm w-full">
      <div className={`${c.bg} border ${c.border} rounded-2xl shadow-2xl shadow-black/10 overflow-hidden`}>
        {/* Accent bar */}
        <div className={`h-1 ${c.accent}`} />

        <div className="p-5 flex items-start gap-4">
          {/* Icon */}
          <div className={`w-10 h-10 rounded-xl ${c.iconBg} flex items-center justify-center shrink-0 font-black text-lg`}>
            {c.icon}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <p className={`font-black text-sm ${c.title}`}>{notification.title}</p>
            {notification.message && (
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">{notification.message}</p>
            )}
          </div>

          {/* Close */}
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors shrink-0 text-sm"
          >
            &times;
          </button>
        </div>
      </div>
    </div>
  );
};

export default Notification;
