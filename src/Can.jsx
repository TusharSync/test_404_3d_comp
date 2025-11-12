// import React, { useRef, useState, useEffect } from "react";
// import * as THREE from "three";


// function Button({ children, onClick, className = "", type = "button" }) {
//     return (
//         <button
//             type={type}
//             onClick={onClick}
//             className={`px-4 py-2 rounded-lg font-medium transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${className}`}
//         >
//             {children}
//         </button>
//     );
// }


// function Card({ children, className = "" }) {
//     return (
//         <div className={`rounded-2xl shadow-md border border-gray-200 bg-white ${className}`}>{children}</div>
//     );
// }


// function CardContent({ children, className = "" }) {
//     return <div className={`p-4 ${className}`}>{children}</div>;
// }
// export default function CanvasDrawApp() {
//   const drawCanvasRef = useRef(null); // top 2D drawing canvas (visible)
//   const threeCanvasRef = useRef(null); // underlying 3D canvas

//   const [scene, setScene] = useState(null);
//   const [renderer, setRenderer] = useState(null);
//   const [camera, setCamera] = useState(null);

//   const [isDrawing, setIsDrawing] = useState(false);
//   const [startPos, setStartPos] = useState({ x: 0, y: 0 });
//   const [lineType, setLineType] = useState("arrow");
//   const [color, setColor] = useState("#000000");
//   const [isShiftPressed, setIsShiftPressed] = useState(false);

//   // init Three.js scene (3D canvas)
//   useEffect(() => {
//     const threeCanvas = threeCanvasRef.current;
//     const renderer = new THREE.WebGLRenderer({ canvas: threeCanvas, antialias: true });
//     renderer.setSize(window.innerWidth * 0.95, window.innerHeight * 0.6);
//     renderer.setClearColor(0xffffff, 1); // white background as requested

//     const scene = new THREE.Scene();
//     const camera = new THREE.PerspectiveCamera(50, (window.innerWidth * 0.95) / (window.innerHeight * 0.6), 0.1, 1000);
//     camera.position.z = 8;

//     // a simple plane as background (optional)
//     const backGeo = new THREE.PlaneGeometry(10, 6);
//     const backMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
//     const backMesh = new THREE.Mesh(backGeo, backMat);
//     scene.add(backMesh);

//     const animate = () => {
//       requestAnimationFrame(animate);
//       renderer.render(scene, camera);
//     };
//     animate();

//     setScene(scene);
//     setCamera(camera);
//     setRenderer(renderer);

//     // cleanup
//     return () => {
//       renderer.dispose && renderer.dispose();
//     };
//   }, []);

//   // init 2D drawing canvas and keyboard listeners
//   useEffect(() => {
//     const canvas = drawCanvasRef.current;
//     canvas.width = window.innerWidth * 0.95;
//     canvas.height = window.innerHeight * 0.6;
//     const ctx = canvas.getContext("2d");
//     ctx.lineWidth = 2;
//     ctx.lineCap = "round";

//     const handleKeyDown = (e) => {
//       if (e.key === "Shift") setIsShiftPressed(true);
//     };
//     const handleKeyUp = (e) => {
//       if (e.key === "Shift") setIsShiftPressed(false);
//     };

//     window.addEventListener("keydown", handleKeyDown);
//     window.addEventListener("keyup", handleKeyUp);

//     return () => {
//       window.removeEventListener("keydown", handleKeyDown);
//       window.removeEventListener("keyup", handleKeyUp);
//     };
//   }, []);

//   const getMousePos = (event) => {
//     const rect = drawCanvasRef.current.getBoundingClientRect();
//     return {
//       x: (event.clientX - rect.left) * (drawCanvasRef.current.width / rect.width),
//       y: (event.clientY - rect.top) * (drawCanvasRef.current.height / rect.height),
//     };
//   };

//   const handleMouseDown = (e) => {
//     const pos = getMousePos(e);
//     setStartPos(pos);
//     setIsDrawing(true);

//     if (lineType === "freehand") {
//       const ctx = drawCanvasRef.current.getContext("2d");
//       ctx.beginPath();
//       ctx.moveTo(pos.x, pos.y);
//       ctx.strokeStyle = color;
//     }
//   };

//   const handleMouseMove = (e) => {
//     if (!isDrawing) return;
//     const pos = getMousePos(e);
//     const ctx = drawCanvasRef.current.getContext("2d");

//     if (lineType === "freehand") {
//       ctx.lineTo(pos.x, pos.y);
//       ctx.strokeStyle = color;
//       ctx.stroke();
//       return;
//     }

//     // For shape preview we want to show only the current preview (not previous placed drawings).
//     // We therefore clear the draw canvas and redraw only the live preview of the current stroke.
//     // Previously we cleared and then later copied the same canvas to 3D which caused disappearance.
//     // We'll keep this logic but ensure that when we transfer to 3D we copy the pixels first.
//     ctx.clearRect(0, 0, drawCanvasRef.current.width, drawCanvasRef.current.height);
//     drawLine(ctx, startPos, isShiftPressed ? getStraightLinePos(startPos, pos) : pos, lineType, color);
//   };

//   const handleMouseUp = (e) => {
//     if (!isDrawing) return;
//     const pos = getMousePos(e);
//     setIsDrawing(false);

//     const adjustedPos = isShiftPressed ? getStraightLinePos(startPos, pos) : pos;

//     // draw final stroke onto the 2D canvas (so the user sees it briefly)
//     const ctx = drawCanvasRef.current.getContext("2d");
//     if (lineType === "freehand") {
//       // freehand already drawn directly to drawCanvas during move
//     } else {
//       // draw final shape on drawCanvas
//       ctx.clearRect(0, 0, drawCanvasRef.current.width, drawCanvasRef.current.height);
//       drawLine(ctx, startPos, adjustedPos, lineType, color);
//     }

//     // --- KEY FIX: create a separate copy canvas and use that as the texture source ---
//     // If we create texture from the live drawCanvas and then clear it, the texture will show cleared content
//     // because CanvasTexture keeps a reference to the source. To avoid that, copy pixels to a new offscreen canvas.
//     const copy = document.createElement("canvas");
//     copy.width = drawCanvasRef.current.width;
//     copy.height = drawCanvasRef.current.height;
//     const copyCtx = copy.getContext("2d");
//     // draw the current drawn content into copy
//     copyCtx.drawImage(drawCanvasRef.current, 0, 0);

//     // create texture from the copy and add it to the 3D scene
//     if (scene) {
//       const tex = new THREE.CanvasTexture(copy);
//       tex.needsUpdate = true;
//       const material = new THREE.MeshBasicMaterial({ map: tex, transparent: true });

//       // map canvas pixels so that 1:1 the plane appears similar aspect
//       const aspect = copy.width / copy.height;
//       const planeHeight = 6;
//       const planeWidth = planeHeight * aspect;
//       const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
//       const mesh = new THREE.Mesh(geometry, material);

//       // place new mesh slightly in front (z) so multiple placed objects do not z-fight
//       mesh.position.z = 0.001 * scene.children.length;
//       scene.add(mesh);
//     }

//     // clear draw canvas after placing to 3D (user drawing surface is reset)
//     ctx.clearRect(0, 0, drawCanvasRef.current.width, drawCanvasRef.current.height);
//   };

//   // helper: straight line helper when Shift pressed
//   const getStraightLinePos = (start, end) => {
//     const dx = Math.abs(end.x - start.x);
//     const dy = Math.abs(end.y - start.y);
//     return dx > dy ? { x: end.x, y: start.y } : { x: start.x, y: end.y };
//   };

//   // drawing helpers (line, arrow head, dot)
//   const drawLine = (ctx, start, end, type, color) => {
//     console.log({start,end},"sdsdsd");
    
//     ctx.beginPath();
//     ctx.strokeStyle = color;
//     ctx.fillStyle = color;
//     ctx.moveTo(start.x, start.y);
//     ctx.lineTo(end.x, end.y);
//     ctx.stroke();

//     const angle = Math.atan2(end.y - start.y, end.x - start.x);

//     if (type === "arrow") {
//       drawArrowHead(ctx, end, angle, color);
//     } else if (type === "dot") {
//       drawDot(ctx, end, color);
//     } else if (type === "double-arrow") {
//       drawArrowHead(ctx, end, angle, color);
//       drawArrowHead(ctx, start, angle + Math.PI, color);
//     }
//   };

//   const drawArrowHead = (ctx, point, angle, color) => {
//     const size = 10;
//     ctx.beginPath();
//     ctx.moveTo(point.x, point.y);
//     ctx.lineTo(point.x - size * Math.cos(angle - Math.PI / 6), point.y - size * Math.sin(angle - Math.PI / 6));
//     ctx.moveTo(point.x, point.y);
//     ctx.lineTo(point.x - size * Math.cos(angle + Math.PI / 6), point.y - size * Math.sin(angle + Math.PI / 6));
//     ctx.strokeStyle = color;
//     ctx.stroke();
//   };

//   const drawDot = (ctx, end, color) => {
//     ctx.beginPath();
//     ctx.arc(end.x, end.y, 5, 0, 2 * Math.PI);
//     ctx.fillStyle = color;
//     ctx.fill();
//   };

//   const clearCanvas = () => {
//     // clear draw canvas and do NOT remove placed 3D objects
//     const ctx = drawCanvasRef.current.getContext("2d");
//     ctx.clearRect(0, 0, drawCanvasRef.current.width, drawCanvasRef.current.height);
//   };

//   return (
//     <div className="flex flex-col items-center p-4 space-y-4 relative">
//       <Card className="w-full max-w-3xl z-20">
//         <CardContent className="flex flex-wrap items-center justify-between p-4 space-x-4">
//           <div className="flex items-center space-x-3">
//             <Button onClick={() => setLineType("arrow")} className={lineType === "arrow" ? "bg-blue-600" : "bg-gray-300 text-black"}>
//               🏹 Arrow Line
//             </Button>
//             <Button onClick={() => setLineType("dot")} className={lineType === "dot" ? "bg-blue-600" : "bg-gray-300 text-black"}>
//               ⚫ Dot Line
//             </Button>
//             <Button onClick={() => setLineType("double-arrow")} className={lineType === "double-arrow" ? "bg-blue-600" : "bg-gray-300 text-black"}>
//               ↔️ Double Arrow Line
//             </Button>
//             <Button onClick={() => setLineType("normal")} className={lineType === "normal" ? "bg-blue-600" : "bg-gray-300 text-black"}>
//               ➖ Normal Line
//             </Button>
//             <Button onClick={() => setLineType("freehand")} className={lineType === "freehand" ? "bg-blue-600" : "bg-gray-300 text-black"}>
//               ✏️ Freehand Draw
//             </Button>
//           </div>

//           <div className="flex items-center space-x-2">
//             <label className="text-sm font-medium">Color:</label>
//             <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-10 h-10 border rounded cursor-pointer" />
//           </div>

//           <Button onClick={clearCanvas} className="bg-red-600">
//             Clear Canvas
//           </Button>
//         </CardContent>
//       </Card>

//       <div className="relative w-[95vw] h-[60vh]">
//         {/* 3D canvas (white background) */}
//         <canvas ref={threeCanvasRef} className="absolute top-0 left-0 w-full h-full z-0 bg-white" />

//         {/* 2D drawing canvas on top (transparent background) */}
//         <canvas
//           ref={drawCanvasRef}
//           onMouseDown={handleMouseDown}
//           onMouseMove={handleMouseMove}
//           onMouseUp={handleMouseUp}
//           className="absolute top-0 left-0 w-full h-full z-10 border border-gray-300 rounded-lg shadow-md bg-transparent cursor-crosshair"
//         />
//       </div>
//     </div>
//   );
// }

import React, { useRef, useState, useEffect } from "react";

function Button({ children, onClick, className = "", type = "button" }) {
    return (
        <button
            type={type}
            onClick={onClick}
            className={`px-4 py-2 rounded-lg font-medium transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${className}`}
        >
            {children}
        </button>
    );
}


function Card({ children, className = "" }) {
    return (
        <div className={`rounded-2xl shadow-md border border-gray-200 bg-white ${className}`}>{children}</div>
    );
}


function CardContent({ children, className = "" }) {
    return <div className={`p-4 ${className}`}>{children}</div>;
}
export default function CanvasDrawApp() {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [lineType, setLineType] = useState("arrow"); // 'arrow', 'dot', 'double-arrow', 'normal', 'freehand'
  const [color, setColor] = useState("#000000");
  const [isShiftPressed, setIsShiftPressed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    canvas.width = window.innerWidth * 0.95;
    canvas.height = window.innerHeight * 0.75;
    const ctx = canvas.getContext("2d");
    ctx.lineWidth = 2;
    ctx.lineCap = "round";

    // Key event listeners
    const handleKeyDown = (e) => {
      if (e.key === "Shift") setIsShiftPressed(true);
    };
    const handleKeyUp = (e) => {
      if (e.key === "Shift") setIsShiftPressed(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  const getMousePos = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  };

  const handleMouseDown = (e) => {
    const pos = getMousePos(e);
    setStartPos(pos);
    setIsDrawing(true);

    if (lineType === "freehand") {
      const ctx = canvasRef.current.getContext("2d");
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }
  };

  const handleMouseMove = (e) => {
    if (!isDrawing) return;
    const pos = getMousePos(e);
    const ctx = canvasRef.current.getContext("2d");

    if (lineType === "freehand") {
      ctx.strokeStyle = color;
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      return;
    }

    const adjustedPos = isShiftPressed ? getStraightLinePos(startPos, pos) : pos;

    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    drawLine(ctx, startPos, adjustedPos, lineType, color);
  };

  const handleMouseUp = (e) => {
    if (!isDrawing) return;
    const pos = getMousePos(e);
    setIsDrawing(false);

    if (lineType === "freehand") return;

    const adjustedPos = isShiftPressed ? getStraightLinePos(startPos, pos) : pos;

    const ctx = canvasRef.current.getContext("2d");
    drawLine(ctx, startPos, adjustedPos, lineType, color);
  };

  // Adjusts line to horizontal or vertical if Shift is pressed
  const getStraightLinePos = (start, end) => {
    const dx = Math.abs(end.x - start.x);
    const dy = Math.abs(end.y - start.y);

    if (dx > dy) {
      return { x: end.x, y: start.y }; // horizontal
    } else {
      return { x: start.x, y: end.y }; // vertical
    }
  };

  const drawLine = (ctx, start, end, type, color) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    if (type === "arrow" || type === "double-arrow" || type === "dot") {
      const angle = Math.atan2(end.y - start.y, end.x - start.x);      
      if (type === "arrow") {
        drawArrowHead(ctx, end, angle, color);
      } else if (type === "dot") {
        drawDot(ctx, end, color);
      } else if (type === "double-arrow") {
        drawArrowHead(ctx, end, angle, color);
        drawArrowHead(ctx, start, angle + Math.PI, color);
      }
    }
  };

  const drawArrowHead = (ctx, point, angle, color) => {
    const size = 200;
    ctx.beginPath();
    console.log(Math.cos(angle - Math.PI / 6),Math.sin(angle - Math.PI / 6),"point.y before",point,point.y);
    
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(
      point.x - size * Math.cos(angle - Math.PI / 6),
      point.y - size * Math.sin(angle - Math.PI / 6)
    );
    console.log(Math.cos(angle - Math.PI / 6),"point.y after",point,point.y,{from:point.x - size * Math.cos(angle - Math.PI / 6),to:point.y - size * Math.sin(angle - Math.PI / 6)});

    ctx.moveTo(point.x, point.y);
    ctx.lineTo(
      point.x - size * Math.cos(angle + Math.PI / 6),
      point.y - size * Math.sin(angle + Math.PI / 6)
    );
    ctx.strokeStyle = color;
    ctx.stroke();
  };

  const drawDot = (ctx, end, color) => {
    ctx.beginPath();
    ctx.arc(end.x, end.y, 5, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  };

  const clearCanvas = () => {
    const ctx = canvasRef.current.getContext("2d");
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
  };

  return (
    <div className="flex flex-col items-center p-4 space-y-4">
      <Card className="w-full max-w-3xl">
        <CardContent className="flex flex-wrap items-center justify-between p-4 space-x-4">
          <div className="flex items-center space-x-3">
            <Button
              onClick={() => setLineType("arrow")}
              className={lineType === "arrow" ? "bg-blue-600" : "bg-gray-300 text-black"}
            >
              🏹 Arrow Line
            </Button>
            <Button
              onClick={() => setLineType("dot")}
              className={lineType === "dot" ? "bg-blue-600" : "bg-gray-300 text-black"}
            >
              ⚫ Dot Line
            </Button>
            <Button
              onClick={() => setLineType("double-arrow")}
              className={lineType === "double-arrow" ? "bg-blue-600" : "bg-gray-300 text-black"}
            >
              ↔️ Double Arrow Line
            </Button>
            <Button
              onClick={() => setLineType("normal")}
              className={lineType === "normal" ? "bg-blue-600" : "bg-gray-300 text-black"}
            >
              ➖ Normal Line
            </Button>
            <Button
              onClick={() => setLineType("freehand")}
              className={lineType === "freehand" ? "bg-blue-600" : "bg-gray-300 text-black"}
            >
              ✏️ Freehand Draw
            </Button>
          </div>

          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium">Color:</label>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-10 h-10 border rounded cursor-pointer"
            />
          </div>

          <Button onClick={clearCanvas} className="bg-red-600">
            Clear Canvas
          </Button>
        </CardContent>
      </Card>

      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        className="border border-gray-300 rounded-lg shadow-md bg-white cursor-crosshair"
      />
    </div>
  );
}