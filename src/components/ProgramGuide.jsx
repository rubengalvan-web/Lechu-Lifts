import React from "react";
import { Sheet } from "./ui.jsx";

// A program's "how to run it" notes.
export default function ProgramGuide({ program, onClose }) {
  return (
    <Sheet title={`${program.name} tips`} onClose={onClose}>
      {program.notes.map((n) => (
        <div key={n.title} style={{ marginBottom: 16 }}>
          <h3 className="h h-item" style={{ marginBottom: 2 }}>
            {n.title}
          </h3>
          <p>{n.text}</p>
        </div>
      ))}
    </Sheet>
  );
}
