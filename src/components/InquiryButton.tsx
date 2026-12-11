/** 「✉ お問い合わせ・ご意見・ご要望」のボタン（シェアのボタンと同じ形。まだ見ていない返信があれば「●」） */
export function InquiryButton({ unread, onClick, className = '' }: { unread: number; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={unread > 0 ? `お問い合わせ・ご意見・ご要望（新しい返信 ${unread} 件）` : 'お問い合わせ・ご意見・ご要望'}
      className={`relative rounded-full px-4 py-2 text-xs font-extrabold whitespace-nowrap active:translate-y-0.5 ${className}`}
    >
      ✉ お問い合わせ・ご意見・ご要望
      {unread > 0 && (
        <span data-testid="inquiry-unread" className="absolute -top-1 -right-1 size-2.5 rounded-full bg-rose-400 ring-2 ring-night-950" />
      )}
    </button>
  );
}
