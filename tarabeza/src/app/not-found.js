import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container center" style={{ padding: '80px 0' }}>
      <div style={{ fontSize: '4rem' }}>🍽️</div>
      <h1>404</h1>
      <p className="muted">This table doesn&apos;t exist · هذه الطربيزة غير موجودة</p>
      <Link href="/" className="btn btn-primary">Tarabeza · طربيزة</Link>
    </div>
  );
}
