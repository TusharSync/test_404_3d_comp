import React, { useEffect, useRef } from "react";
import { drawText } from 'canvas-txt';

export default function TextAlignmentDemo() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    const text =
      "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);
    ctx.font = "16px Arial";
    ctx.fillStyle = "#000";

    const alignments = ["left", "center", "right", "justify"];

    alignments.forEach((align, index) => {
      drawText(ctx, text, 10, 10 + index * 100, width - 20, 80, {
        align,
        vAlign: "top",
        font: "Arial",
        fontSize: 16,
        lineHeight: 18,
      });

      ctx.fillText(`Align: ${align}`, 10, 5 + index * 100);
    });
  }, []);

  return (
    <div style={{ textAlign: "center", padding: "20px" }}>
      <h3>Canvas Text Alignment Demo (canvas-txt)</h3>
      <canvas
        ref={canvasRef}
        width={400}
        height={420}
        style={{ border: "1px solid #ccc" }}
      />
    </div>
  );
}
