import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { QRCodeSVG } from "qrcode.react";

const API_URL = "http://localhost:4000/";
const FORMATOS_PERMITIDOS = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_MB = 2;

async function graphqlRequest(query, variables = {}) {
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    const json = await res.json();
    if (json.errors) return null;
    return json.data;
  } catch {
    return null;
  }
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [seccionActiva, setSeccionActiva] = useState("catalogo");
  const [backendConectado, setBackendConectado] = useState(false);

  const usuarioGuardado = JSON.parse(localStorage.getItem("agora_usuario") || "null");

  const usuario = {
    nombre: usuarioGuardado
      ? `${usuarioGuardado.nombre} ${usuarioGuardado.apellido || ""}`.trim()
      : "Usuario CBTIS 122",
    correo: usuarioGuardado?.correo || "",
    matricula: usuarioGuardado?.matricula || "CBTIS122",
    telefono: usuarioGuardado?.telefono || "",
    plantel: "CBTIS No. 122 · Chihuahua",
    especialidad: "Programación / Comunidad Escolar",
    rol: usuarioGuardado?.rol || "Estudiante",
  };

  const inicialesAvatar =
    usuario.nombre
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0].toUpperCase())
      .join("") || "U";

  // --- CATÁLOGO E IMÁGENES (SOLO DATOS REALES) ---
  const [productos, setProductos] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [nuevoTitulo, setNuevoTitulo] = useState("");
  const [nuevaCategoria, setNuevaCategoria] = useState("Libros");
  const [nuevoTipo, setNuevoTipo] = useState("Donación");
  const [precioVenta, setPrecioVenta] = useState("");
  const [archivoImagen, setArchivoImagen] = useState(null);
  const [previewImagen, setPreviewImagen] = useState("");
  const [errorProducto, setErrorProducto] = useState("");

  // --- ACTIVIDAD Y TAREAS (SOLO REGISTROS DE SESIÓN / USUARIO) ---
  const [tareas, setTareas] = useState([]);
  const [nuevaTarea, setNuevaTarea] = useState("");
  const [errorTarea, setErrorTarea] = useState("");

  // --- EVIDENCIAS QR (SOLO BD) ---
  const [tipoEvidencia, setTipoEvidencia] = useState("pedido");
  const [idTransaccionQR, setIdTransaccionQR] = useState("");
  const [evidenciasQR, setEvidenciasQR] = useState([]);
  const [qrSeleccionado, setQrSeleccionado] = useState(null);

  // --- CALIFICACIONES (SOLO BD) ---
  const [usuarioCalificado, setUsuarioCalificado] = useState("");
  const [idTransaccionCal, setIdTransaccionCal] = useState("");
  const [puntuacion, setPuntuacion] = useState(5);
  const [comentarioCal, setComentarioCal] = useState("");
  const [calificaciones, setCalificaciones] = useState([]);

  // --- MENSAJERÍA (SOLO BD) ---
  const [destinatario, setDestinatario] = useState("");
  const [idPublicacionMsg, setIdPublicacionMsg] = useState("");
  const [textoMensaje, setTextoMensaje] = useState("");
  const [mensajes, setMensajes] = useState([]);

  useEffect(() => {
    async function cargarDatosReales() {
      const data = await graphqlRequest(`
        query {
          productos {
            id
            titulo
            categoria
            tipo
            autor
            imagenUrl
          }
          mensajes {
            id
            id_remitente
            id_destinatario
            id_publicacion
            contenido
          }
          calificaciones {
            id
            id_usuario_calificado
            id_usuario_calificador
            id_transaccion
            puntuacion
            comentario
          }
          evidenciasQR {
            id
            folio
            id_transaccion
            tipo_evidencia
            usuario
            payload_qr
            fecha_registro
          }
        }
      `);

      if (data) {
        setBackendConectado(true);
        if (Array.isArray(data.productos)) setProductos(data.productos);
        if (Array.isArray(data.mensajes)) setMensajes(data.mensajes);
        if (Array.isArray(data.calificaciones)) setCalificaciones(data.calificaciones);
        if (Array.isArray(data.evidenciasQR)) {
          setEvidenciasQR(data.evidenciasQR);
          if (data.evidenciasQR.length > 0) {
            setQrSeleccionado(data.evidenciasQR[0]);
          }
        }
      }
    }
    cargarDatosReales();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("agora_token");
    localStorage.removeItem("agora_usuario");
    navigate("/login");
  };

  const handleSeleccionarImagen = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setArchivoImagen(null);
      setPreviewImagen("");
      return;
    }

    if (!FORMATOS_PERMITIDOS.includes(file.type)) {
      e.target.value = "";
      setArchivoImagen(null);
      setPreviewImagen("");
      setErrorProducto(
        "Formato no permitido. Solo se aceptan imágenes JPG, JPEG, PNG o WEBP."
      );
      return;
    }

    const tamanoMB = file.size / (1024 * 1024);
    if (tamanoMB > MAX_MB) {
      e.target.value = "";
      setArchivoImagen(null);
      setPreviewImagen("");
      setErrorProducto(
        `La imagen supera el límite de ${MAX_MB} MB (${tamanoMB.toFixed(2)} MB).`
      );
      return;
    }

    setErrorProducto("");
    setArchivoImagen(file);
    setPreviewImagen(URL.createObjectURL(file));
  };

  const handlePublicarProducto = async (e) => {
    e.preventDefault();
    if (!nuevoTitulo.trim()) {
      setErrorProducto("Escribe el nombre del artículo que deseas publicar.");
      return;
    }

    let etiquetaModalidad = nuevoTipo;
    if (nuevoTipo === "Venta") {
      const monto = Number(precioVenta);
      if (!precioVenta || isNaN(monto) || monto <= 0) {
        setErrorProducto("Escribe un precio válido mayor a $0 para la venta.");
        return;
      }
      etiquetaModalidad = `Venta · $${monto}`;
    }

    const rutaArchivo = archivoImagen
      ? `/uploads/productos/${archivoImagen.name.replace(/\s+/g, "_")}`
      : "";

    const nuevo = {
      id: Date.now().toString(),
      titulo: nuevoTitulo.trim(),
      categoria: nuevaCategoria,
      tipo: etiquetaModalidad,
      autor: `${usuario.nombre} (${usuario.matricula})`,
      imagenUrl: previewImagen || rutaArchivo,
    };

    setProductos([nuevo, ...productos]);
    setNuevoTitulo("");
    setPrecioVenta("");
    setArchivoImagen(null);
    setPreviewImagen("");
    setErrorProducto("");

    setTareas([
      {
        id: Date.now() + 1,
        texto: `Publicaste: ${nuevo.titulo} (${etiquetaModalidad})`,
        fecha: new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }),
      },
      ...tareas,
    ]);

    await graphqlRequest(
      `
      mutation($titulo: String!, $categoria: String!, $tipo: String!, $autor: String!, $imagenUrl: String) {
        crearProducto(
          titulo: $titulo
          categoria: $categoria
          tipo: $tipo
          autor: $autor
          imagenUrl: $imagenUrl
        ) { id }
      }
      `,
      {
        titulo: nuevo.titulo,
        categoria: nuevo.categoria,
        tipo: nuevo.tipo,
        autor: nuevo.autor,
        imagenUrl: rutaArchivo,
      }
    );
  };

  const productosFiltrados = productos.filter(
    (p) =>
      p.titulo.toLowerCase().includes(busqueda.toLowerCase()) ||
      p.categoria.toLowerCase().includes(busqueda.toLowerCase())
  );

  const handleAgregarTarea = (e) => {
    e.preventDefault();
    if (!nuevaTarea.trim()) {
      setErrorTarea("La tarea o registro no puede estar vacío.");
      return;
    }
    setTareas([
      {
        id: Date.now(),
        texto: nuevaTarea.trim(),
        fecha: new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }),
      },
      ...tareas,
    ]);
    setNuevaTarea("");
    setErrorTarea("");
  };

  const handleEliminarTarea = (id) => {
    setTareas(tareas.filter((t) => t.id !== id));
  };

  const handleGenerarQR = async (e) => {
    e.preventDefault();
    const folio = `QR-${tipoEvidencia.toUpperCase()}-${Date.now().toString().slice(-6)}`;
    const transaccionLimpia = idTransaccionQR.trim() || `TX-${Date.now().toString().slice(-5)}`;
    const fechaIso = new Date().toISOString();
    const payloadQR = JSON.stringify({
      folio,
      idTransaccion: transaccionLimpia,
      tipoEvidencia,
      usuario: usuario.matricula,
      fecha: fechaIso,
    });

    const nuevaEv = {
      id: Date.now().toString(),
      folio,
      id_transaccion: transaccionLimpia,
      tipo_evidencia: tipoEvidencia,
      usuario: usuario.matricula,
      payload_qr: payloadQR,
      fecha_registro: new Date().toLocaleString("es-MX"),
    };

    setEvidenciasQR([nuevaEv, ...evidenciasQR]);
    setQrSeleccionado(nuevaEv);
    setIdTransaccionQR("");

    await graphqlRequest(
      `
      mutation($folio: String!, $id_transaccion: String!, $tipo_evidencia: String!, $usuario: String!, $payload_qr: String!) {
        guardarEvidenciaQR(
          folio: $folio
          id_transaccion: $id_transaccion
          tipo_evidencia: $tipo_evidencia
          usuario: $usuario
          payload_qr: $payload_qr
        ) { id }
      }
      `,
      nuevaEv
    );
  };

  const handleCrearCalificacion = async (e) => {
    e.preventDefault();
    if (!usuarioCalificado.trim()) return;

    const nuevaCal = {
      id: Date.now().toString(),
      id_usuario_calificado: usuarioCalificado.trim(),
      id_usuario_calificador: usuario.matricula,
      id_transaccion: idTransaccionCal.trim() || `TX-${Date.now().toString().slice(-5)}`,
      puntuacion: Number(puntuacion),
      comentario: comentarioCal.trim(),
    };

    setCalificaciones([nuevaCal, ...calificaciones]);
    setUsuarioCalificado("");
    setIdTransaccionCal("");
    setComentarioCal("");

    await graphqlRequest(
      `
      mutation($id_usuario_calificado: String!, $id_usuario_calificador: String!, $id_transaccion: String!, $puntuacion: Int!, $comentario: String) {
        crearCalificacion(
          id_usuario_calificado: $id_usuario_calificado
          id_usuario_calificador: $id_usuario_calificador
          id_transaccion: $id_transaccion
          puntuacion: $puntuacion
          comentario: $comentario
        ) { id }
      }
      `,
      nuevaCal
    );
  };

  const handleEnviarMensaje = async (e) => {
    e.preventDefault();
    if (!textoMensaje.trim() || !destinatario.trim()) return;

    const nuevoMsg = {
      id: Date.now().toString(),
      id_remitente: usuario.matricula,
      id_destinatario: destinatario.trim(),
      id_publicacion: idPublicacionMsg.trim() || "GENERAL",
      contenido: textoMensaje.trim(),
    };

    setMensajes([nuevoMsg, ...mensajes]);
    setTextoMensaje("");

    await graphqlRequest(
      `
      mutation($id_remitente: String!, $id_destinatario: String!, $id_publicacion: String, $contenido: String!) {
        enviarMensaje(
          id_remitente: $id_remitente
          id_destinatario: $id_destinatario
          id_publicacion: $id_publicacion
          contenido: $contenido
        ) { id }
      }
      `,
      nuevoMsg
    );
  };

  const promedioCalificacion = calificaciones.length
    ? (
        calificaciones.reduce((acc, item) => acc + Number(item.puntuacion || 0), 0) /
        calificaciones.length
      ).toFixed(1)
    : "0.0";

  const titulos = {
    catalogo: "Mercado Escolar · Artículos del Campus",
    actividad: "Panel de Control · Mi Actividad y Pendientes",
    qr: "Evidencias con Código QR · Pedido, Recibido y Confirmación",
    calificaciones: `Puntuación y Calificaciones · Promedio ${promedioCalificacion} ★`,
    mensajes: "Mensajería del Campus · Chat y Registros",
    perfil: "Perfil de Usuario · Datos Generales",
  };

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div>
          <div className="sidebar-brand">
            <img src="/agoralogo.jpeg" alt="Logo ÁGORA" className="logo-img-sm" />
          </div>

          <ul className="sidebar-menu">
            <li>
              <a
                href="#catalogo"
                className={seccionActiva === "catalogo" ? "active" : ""}
                onClick={(e) => {
                  e.preventDefault();
                  setSeccionActiva("catalogo");
                }}
              >
                Explorar Campus
              </a>
            </li>
            <li>
              <a
                href="#actividad"
                className={seccionActiva === "actividad" ? "active" : ""}
                onClick={(e) => {
                  e.preventDefault();
                  setSeccionActiva("actividad");
                }}
              >
                Mi Actividad y Tareas
              </a>
            </li>
            <li>
              <a
                href="#qr"
                className={seccionActiva === "qr" ? "active" : ""}
                onClick={(e) => {
                  e.preventDefault();
                  setSeccionActiva("qr");
                }}
              >
                Evidencias QR ({evidenciasQR.length})
              </a>
            </li>
            <li>
              <a
                href="#calificaciones"
                className={seccionActiva === "calificaciones" ? "active" : ""}
                onClick={(e) => {
                  e.preventDefault();
                  setSeccionActiva("calificaciones");
                }}
              >
                Calificaciones ({promedioCalificacion}★)
              </a>
            </li>
            <li>
              <a
                href="#mensajes"
                className={seccionActiva === "mensajes" ? "active" : ""}
                onClick={(e) => {
                  e.preventDefault();
                  setSeccionActiva("mensajes");
                }}
              >
                Mensajería ({mensajes.length})
              </a>
            </li>

            <li className="perfil-menu-item">
              <div className="perfil-menu-trigger">
                <a
                  href="#perfil"
                  className={seccionActiva === "perfil" ? "active" : ""}
                  onClick={(e) => {
                    e.preventDefault();
                    setSeccionActiva("perfil");
                  }}
                >
                  Perfil
                </a>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-logout perfil-hover-logout"
                >
                  Cerrar sesión
                </button>
              </div>
            </li>
          </ul>
        </div>

        <div className="sidebar-footer-box">
          <div className="sidebar-user-mini">
            <p className="sidebar-user-name">{usuario.nombre}</p>
            <p className="sidebar-user-mail">
              {backendConectado ? "MongoDB: Conectado" : "Sin conexión a BD"}
            </p>
          </div>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <h2>{titulos[seccionActiva]}</h2>
          <div className="kpi-group">
            <span className="kpi-pill">Artículos: {productos.length}</span>
            <span className="kpi-pill">Mis Tareas: {tareas.length}</span>
            <span className="kpi-pill">QR: {evidenciasQR.length}</span>
          </div>
        </header>

        {seccionActiva === "catalogo" && (
          <div>
            <div className="panel-box">
              <div className="panel-header-row">
                <h3>Publicar un útil escolar</h3>
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por nombre o categoría..."
                  className="search-bar"
                />
              </div>

              <div
                style={{
                  backgroundColor: "rgba(44, 194, 147, 0.1)",
                  border: "1px solid var(--border-dark)",
                  borderRadius: "10px",
                  padding: "0.65rem 0.9rem",
                  marginBottom: "0.9rem",
                  fontSize: "0.84rem",
                  color: "var(--text-muted)",
                }}
              >
                <strong style={{ color: "var(--accent-green)" }}>
                  Aviso de restricciones para subir imágenes y artículos:
                </strong>{" "}
                Solo se permiten imágenes en formato JPG, JPEG, PNG o WEBP de hasta{" "}
                <strong>{MAX_MB} MB</strong>. Publica únicamente material escolar válido
                (libros, calculadoras, uniformes, papelería o equipo académico). No se
                permite contenido ofensivo, objetos prohibidos ni archivos pesados.
              </div>

              <form onSubmit={handlePublicarProducto} className="form-inline-row">
                <input
                  type="text"
                  value={nuevoTitulo}
                  onChange={(e) => setNuevoTitulo(e.target.value)}
                  placeholder="Nombre del artículo escolar..."
                  className="search-bar form-grow"
                />
                <select
                  value={nuevaCategoria}
                  onChange={(e) => setNuevaCategoria(e.target.value)}
                  className="search-bar select-compact"
                >
                  <option value="Libros">Libros</option>
                  <option value="Electrónica">Electrónica</option>
                  <option value="Uniformes">Uniformes</option>
                  <option value="Papelería">Papelería</option>
                </select>
                <select
                  value={nuevoTipo}
                  onChange={(e) => {
                    setNuevoTipo(e.target.value);
                    if (e.target.value !== "Venta") setPrecioVenta("");
                  }}
                  className="search-bar select-compact"
                >
                  <option value="Donación">Donación</option>
                  <option value="Trueque">Trueque</option>
                  <option value="Venta">Venta</option>
                </select>

                {nuevoTipo === "Venta" && (
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={precioVenta}
                    onChange={(e) => setPrecioVenta(e.target.value)}
                    placeholder="Precio $"
                    className="search-bar"
                    style={{ width: "115px" }}
                  />
                )}

                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={handleSeleccionarImagen}
                  className="search-bar"
                  style={{ width: "auto", padding: "0.45rem 0.75rem" }}
                />
                <button type="submit" className="btn-submit btn-inline">
                  Publicar
                </button>
              </form>

              {previewImagen && (
                <div style={{ marginTop: "0.8rem", display: "flex", alignItems: "center", gap: "0.8rem" }}>
                  <img
                    src={previewImagen}
                    alt="Vista previa del artículo"
                    style={{
                      width: "68px",
                      height: "68px",
                      objectFit: "cover",
                      borderRadius: "10px",
                      border: "1px solid var(--border-dark)",
                    }}
                  />
                  <span className="product-meta">
                    {archivoImagen?.name} ({(archivoImagen?.size / (1024 * 1024)).toFixed(2)} MB)
                  </span>
                </div>
              )}

              {errorProducto && <p className="error-text">{errorProducto}</p>}
            </div>

            {productosFiltrados.length === 0 ? (
              <div className="panel-box" style={{ textAlign: "center" }}>
                <p className="product-meta">
                  Aún no hay artículos registrados en el catálogo. Publica el primero arriba.
                </p>
              </div>
            ) : (
              <div className="catalog-grid">
                {productosFiltrados.map((item) => (
                  <div key={item.id} className="product-card">
                    <div className="product-img-placeholder" style={{ padding: 0, overflow: "hidden" }}>
                      {item.imagenUrl ? (
                        <img
                          src={item.imagenUrl}
                          alt={item.titulo}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                            e.currentTarget.parentElement.textContent = item.categoria;
                          }}
                        />
                      ) : (
                        item.categoria
                      )}
                    </div>
                    <div className="product-info">
                      <span className="product-tag">{item.tipo}</span>
                      <h4>{item.titulo}</h4>
                      <p className="product-meta">Publicado por: {item.autor}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {seccionActiva === "actividad" && (
          <div>
            <div className="panel-box">
              <h3>Registrar Nueva Actividad o Pendiente</h3>
              <form onSubmit={handleAgregarTarea} className="form-inline-row">
                <input
                  type="text"
                  value={nuevaTarea}
                  onChange={(e) => setNuevaTarea(e.target.value)}
                  placeholder="Escribe un pendiente o registro..."
                  className="search-bar form-grow"
                />
                <button type="submit" className="btn-submit btn-inline">
                  Agregar
                </button>
              </form>
              {errorTarea && <p className="error-text">{errorTarea}</p>}
            </div>

            {tareas.length === 0 ? (
              <div className="panel-box" style={{ textAlign: "center" }}>
                <p className="product-meta">No tienes actividades registradas todavía.</p>
              </div>
            ) : (
              <div className="task-list">
                {tareas.map((tarea) => (
                  <div key={tarea.id} className="product-card task-row">
                    <div>
                      <span className="task-title">{tarea.texto}</span>
                      <span className="task-date">{tarea.fecha}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleEliminarTarea(tarea.id)}
                      className="btn-delete-task"
                    >
                      Eliminar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {seccionActiva === "qr" && (
          <div>
            <div className="panel-box">
              <h3>Generar QR de Evidencia (Pedido / Recibido / Confirmación)</h3>
              <form onSubmit={handleGenerarQR} className="form-inline-row">
                <select
                  value={tipoEvidencia}
                  onChange={(e) => setTipoEvidencia(e.target.value)}
                  className="search-bar select-compact"
                >
                  <option value="pedido">Pedido</option>
                  <option value="recibido">Recibido</option>
                  <option value="confirmacion">Confirmación</option>
                </select>
                <input
                  type="text"
                  value={idTransaccionQR}
                  onChange={(e) => setIdTransaccionQR(e.target.value)}
                  placeholder="ID de transacción o intercambio..."
                  className="search-bar form-grow"
                />
                <button type="submit" className="btn-submit btn-inline">
                  Generar y Guardar QR
                </button>
              </form>
            </div>

            <div className="panel-box" style={{ overflowX: "auto" }}>
              <h3>Tabla de Evidencias QR Registradas</h3>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "0.88rem",
                  marginTop: "0.5rem",
                }}
              >
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-dark)", textAlign: "left" }}>
                    <th style={{ padding: "0.65rem" }}>Folio</th>
                    <th style={{ padding: "0.65rem" }}>Tipo de Evidencia</th>
                    <th style={{ padding: "0.65rem" }}>Transacción</th>
                    <th style={{ padding: "0.65rem" }}>Usuario</th>
                    <th style={{ padding: "0.65rem" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {evidenciasQR.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ padding: "1rem", textAlign: "center", color: "var(--text-muted)" }}>
                        Sin evidencias QR registradas en la base de datos.
                      </td>
                    </tr>
                  ) : (
                    evidenciasQR.map((ev) => (
                      <tr key={ev.id} style={{ borderBottom: "1px solid var(--border-dark)" }}>
                        <td style={{ padding: "0.65rem", fontWeight: 700 }}>{ev.folio}</td>
                        <td style={{ padding: "0.65rem" }}>
                          <span className="product-tag">{ev.tipo_evidencia.toUpperCase()}</span>
                        </td>
                        <td style={{ padding: "0.65rem" }}>{ev.id_transaccion}</td>
                        <td style={{ padding: "0.65rem" }}>{ev.usuario}</td>
                        <td style={{ padding: "0.65rem" }}>
                          <button
                            type="button"
                            onClick={() => setQrSeleccionado(ev)}
                            className="btn-submit btn-inline"
                            style={{ padding: "0.35rem 0.75rem", fontSize: "0.8rem" }}
                          >
                            Ver QR
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {qrSeleccionado && (
              <div className="panel-box" style={{ textAlign: "center" }}>
                <span className="product-tag">
                  {qrSeleccionado.tipo_evidencia.toUpperCase()} · {qrSeleccionado.folio}
                </span>
                <div style={{ margin: "0.75rem 0" }}>
                  <div
                    style={{
                      background: "#ffffff",
                      padding: "0.8rem",
                      borderRadius: "12px",
                      display: "inline-block",
                    }}
                  >
                    <QRCodeSVG value={qrSeleccionado.payload_qr} size={150} />
                  </div>
                </div>
                <p className="product-meta">
                  Transacción: {qrSeleccionado.id_transaccion} · Usuario: {qrSeleccionado.usuario}
                </p>
              </div>
            )}
          </div>
        )}

        {seccionActiva === "calificaciones" && (
          <div>
            <div className="panel-box">
              <h3>Calificar Intercambio o Entrega (1 a 5)</h3>
              <form onSubmit={handleCrearCalificacion} className="form-inline-row">
                <input
                  type="text"
                  required
                  value={usuarioCalificado}
                  onChange={(e) => setUsuarioCalificado(e.target.value)}
                  placeholder="Matrícula o ID del usuario"
                  className="search-bar"
                />
                <input
                  type="text"
                  value={idTransaccionCal}
                  onChange={(e) => setIdTransaccionCal(e.target.value)}
                  placeholder="ID de transacción"
                  className="search-bar"
                />
                <select
                  value={puntuacion}
                  onChange={(e) => setPuntuacion(e.target.value)}
                  className="search-bar select-compact"
                >
                  <option value={5}>5 ★ Excelente</option>
                  <option value={4}>4 ★ Muy bueno</option>
                  <option value={3}>3 ★ Bueno</option>
                  <option value={2}>2 ★ Regular</option>
                  <option value={1}>1 ★ Malo</option>
                </select>
                <input
                  type="text"
                  value={comentarioCal}
                  onChange={(e) => setComentarioCal(e.target.value)}
                  placeholder="Comentario del intercambio..."
                  className="search-bar form-grow"
                />
                <button type="submit" className="btn-submit btn-inline">
                  Guardar Calificación
                </button>
              </form>
            </div>

            {calificaciones.length === 0 ? (
              <div className="panel-box" style={{ textAlign: "center" }}>
                <p className="product-meta">Aún no hay calificaciones registradas en la base de datos.</p>
              </div>
            ) : (
              <div className="task-list">
                {calificaciones.map((cal) => (
                  <div key={cal.id} className="product-card task-row">
                    <div>
                      <span className="task-title">
                        {cal.id_usuario_calificado} · {cal.puntuacion} / 5 ★
                      </span>
                      <span className="task-date">{cal.comentario}</span>
                    </div>
                    <span className="product-tag">{cal.id_transaccion}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {seccionActiva === "mensajes" && (
          <div>
            <div className="panel-box">
              <h3>Enviar Mensaje</h3>
              <form onSubmit={handleEnviarMensaje} className="form-inline-row">
                <input
                  type="text"
                  required
                  value={destinatario}
                  onChange={(e) => setDestinatario(e.target.value)}
                  placeholder="Matrícula o ID destinatario"
                  className="search-bar"
                />
                <input
                  type="text"
                  value={idPublicacionMsg}
                  onChange={(e) => setIdPublicacionMsg(e.target.value)}
                  placeholder="ID publicación"
                  className="search-bar"
                />
                <input
                  type="text"
                  required
                  value={textoMensaje}
                  onChange={(e) => setTextoMensaje(e.target.value)}
                  placeholder="Escribe tu mensaje..."
                  className="search-bar form-grow"
                />
                <button type="submit" className="btn-submit btn-inline">
                  Enviar
                </button>
              </form>
            </div>

            {mensajes.length === 0 ? (
              <div className="panel-box" style={{ textAlign: "center" }}>
                <p className="product-meta">No hay mensajes registrados en la base de datos.</p>
              </div>
            ) : (
              <div className="task-list">
                {mensajes.map((m) => (
                  <div key={m.id} className="product-card task-row">
                    <div>
                      <span className="task-title">
                        {m.id_remitente} → {m.id_destinatario}
                      </span>
                      <span className="task-date">{m.contenido}</span>
                    </div>
                    <span className="product-tag">{m.id_publicacion}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {seccionActiva === "perfil" && (
          <div className="panel-box profile-card">
            <div className="profile-header">
              <div className="profile-avatar">{inicialesAvatar}</div>
              <div>
                <h3>{usuario.nombre}</h3>
                <p className="profile-subtitle">
                  {usuario.rol} · Promedio: {promedioCalificacion} ★
                </p>
              </div>
            </div>

            <div className="profile-grid">
              <div className="profile-item">
                <span className="profile-label">Correo Institucional</span>
                <span className="profile-value">{usuario.correo || "No especificado"}</span>
              </div>
              <div className="profile-item">
                <span className="profile-label">Matrícula / ID</span>
                <span className="profile-value">{usuario.matricula}</span>
              </div>
              <div className="profile-item">
                <span className="profile-label">Teléfono</span>
                <span className="profile-value">{usuario.telefono || "No especificado"}</span>
              </div>
              <div className="profile-item">
                <span className="profile-label">Plantel</span>
                <span className="profile-value">{usuario.plantel}</span>
              </div>
              <div className="profile-item">
                <span className="profile-label">Área / Especialidad</span>
                <span className="profile-value">{usuario.especialidad}</span>
              </div>
            </div>

            <div className="profile-actions">
              <button
                type="button"
                onClick={handleLogout}
                className="btn-logout btn-logout-inline"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
