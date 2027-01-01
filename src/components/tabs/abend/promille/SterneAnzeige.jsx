// Render filled / half / empty stars
export default function SterneAnzeige({ value, maxStars = 5 }) {
  const stars = [];
  for (let i = 1; i <= maxStars; i++) {
    if (value >= i) {
      stars.push(<span key={i} className="text-system-yellow">★</span>);
    } else if (value >= i - 0.5) {
      stars.push(<span key={i} className="text-system-yellow opacity-60">★</span>);
    } else {
      stars.push(<span key={i} className="text-text-tertiary">★</span>);
    }
  }
  return stars;
}
