"use client";
import { useEffect, useState } from "react";

type Cart = { items: { id: string; name: string; price: number; quantity: number }[]; total: number };

// The live basket. It reloads whenever `version` changes (after each Genie answer).
export default function CartPanel({ token, version }: { token: string; version: number }) {
  const [cart, setCart] = useState<Cart | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/cart", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => alive && setCart(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [token, version]);

  return (
    <aside className="card cart">
      <h2>Your basket</h2>
      {!cart || cart.items.length === 0 ? (
        <p className="muted">Empty. Ask Genie for some food.</p>
      ) : (
        <>
          <ul>
            {cart.items.map((item) => (
              <li key={item.id}>
                <span>{item.quantity} × {item.name}</span>
                <span>₹{item.price * item.quantity}</span>
              </li>
            ))}
          </ul>
          <p className="total"><span>Total</span><span>₹{cart.total}</span></p>
        </>
      )}
    </aside>
  );
}