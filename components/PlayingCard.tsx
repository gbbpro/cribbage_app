import { cardName, HIDDEN, rankLabel, suitLabel, suitOf, type Card } from "@/lib/engine";

type Props = { card: Card; onClick?: () => void; raised?: boolean; dim?: boolean; disabled?: boolean; tag?: string };

export default function PlayingCard({ card, onClick, raised, dim, disabled, tag }: Props) {
  if (card === HIDDEN) return <span className="card back" role="img" aria-label="Face-down card" />;
  const red = suitOf(card) === 1 || suitOf(card) === 2;
  const cls = `card${red ? " red" : ""}${raised ? " raised" : ""}${dim ? " dim" : ""}`;
  const face = (
    <>
      <span className="rank">{rankLabel(card)}</span>
      <span className="suit">{suitLabel(card) + "\uFE0E"}</span>
      {tag && <span className="tag">{tag}</span>}
    </>
  );
  return onClick ? (
    <button type="button" className={cls} onClick={onClick} disabled={disabled} aria-pressed={!!raised} aria-label={cardName(card)}>
      {face}
    </button>
  ) : (
    <span className={cls} role="img" aria-label={cardName(card)}>
      {face}
    </span>
  );
}
