-- =====================================================================
-- IRON CORE - Modelo físico de la base de datos
-- Tomado de "Especificación del Modelado de Base de Datos" (Rev. 1.0)
-- Motor: MySQL 8.4 LTS (o 8.0.16 o superior) (InnoDB, utf8mb4)
-- Uso:  mysql -u root -p < db/schema.sql
-- =====================================================================
CREATE DATABASE IF NOT EXISTS ironcore_gym
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ironcore_gym;

CREATE TABLE USUARIO_SISTEMA (
  idUsuarioSistema INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  usuario VARCHAR(50) NOT NULL UNIQUE,
  contrasena VARCHAR(255) NOT NULL, -- hash, nunca texto plano
  rol VARCHAR(20) NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'Activo',
  CONSTRAINT chk_usuario_rol CHECK (rol IN ('Encargado','Recepcion','Entrenador')),
  CONSTRAINT chk_usuario_estado CHECK (estado IN ('Activo','Inactivo'))
) ENGINE=InnoDB;

CREATE TABLE MIEMBRO (
  idMiembro INT AUTO_INCREMENT PRIMARY KEY,
  idEntrenador INT NULL,
  nombre VARCHAR(100) NOT NULL,
  telefono VARCHAR(20) NOT NULL,
  correo VARCHAR(100) NULL,
  fechaRegistro DATE NOT NULL DEFAULT (CURRENT_DATE),
  estado VARCHAR(20) NOT NULL DEFAULT 'Activo',
  CONSTRAINT chk_miembro_estado CHECK (estado IN ('Activo','Inactivo','Baja')),
  CONSTRAINT fk_miembro_entrenador FOREIGN KEY (idEntrenador) REFERENCES USUARIO_SISTEMA(idUsuarioSistema)
) ENGINE=InnoDB;

CREATE TABLE TIPO_MEMBRESIA (
  idTipoMembresia INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE,
  duracionDias INT NOT NULL,
  precio DECIMAL(10,2) NOT NULL,
  descripcion VARCHAR(255) NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'Activo',
  CONSTRAINT chk_tipo_duracion CHECK (duracionDias > 0),
  CONSTRAINT chk_tipo_precio CHECK (precio >= 0),
  CONSTRAINT chk_tipo_estado CHECK (estado IN ('Activo','Inactivo'))
) ENGINE=InnoDB;

CREATE TABLE MEMBRESIA (
  idMembresia INT AUTO_INCREMENT PRIMARY KEY,
  idMiembro INT NOT NULL,
  idTipoMembresia INT NOT NULL,
  fechaInicio DATE NOT NULL,
  fechaVencimiento DATE NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'Vigente',
  miembroVigente INT GENERATED ALWAYS AS (IF(estado = 'Vigente', idMiembro, NULL)) STORED,
  CONSTRAINT chk_membresia_fechas CHECK (fechaVencimiento >= fechaInicio),
  CONSTRAINT chk_membresia_estado CHECK (estado IN ('Vigente','Vencida','Cancelada')),
  CONSTRAINT uq_membresia_vigente UNIQUE (miembroVigente),
  CONSTRAINT fk_membresia_miembro FOREIGN KEY (idMiembro) REFERENCES MIEMBRO(idMiembro),
  CONSTRAINT fk_membresia_tipo FOREIGN KEY (idTipoMembresia) REFERENCES TIPO_MEMBRESIA(idTipoMembresia)
) ENGINE=InnoDB;

CREATE TABLE PAGO (
  idPago INT AUTO_INCREMENT PRIMARY KEY,
  idMembresia INT NOT NULL,
  idUsuarioSistema INT NOT NULL,
  monto DECIMAL(10,2) NOT NULL,
  fechaPago DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  metodoPago VARCHAR(20) NOT NULL DEFAULT 'Efectivo',
  CONSTRAINT chk_pago_monto CHECK (monto > 0),
  CONSTRAINT chk_pago_metodo CHECK (metodoPago IN ('Efectivo','Tarjeta','Transferencia')),
  CONSTRAINT fk_pago_membresia FOREIGN KEY (idMembresia) REFERENCES MEMBRESIA(idMembresia),
  CONSTRAINT fk_pago_usuario FOREIGN KEY (idUsuarioSistema) REFERENCES USUARIO_SISTEMA(idUsuarioSistema)
) ENGINE=InnoDB;

CREATE TABLE ASISTENCIA (
  idAsistencia INT AUTO_INCREMENT PRIMARY KEY,
  idMiembro INT NOT NULL,
  idUsuarioSistema INT NOT NULL,
  fecha DATE NOT NULL DEFAULT (CURRENT_DATE),
  horaEntrada TIME NOT NULL DEFAULT (CURRENT_TIME),
  CONSTRAINT uq_asistencia_miembro_dia UNIQUE (idMiembro, fecha),
  CONSTRAINT fk_asistencia_miembro FOREIGN KEY (idMiembro) REFERENCES MIEMBRO(idMiembro),
  CONSTRAINT fk_asistencia_usuario FOREIGN KEY (idUsuarioSistema) REFERENCES USUARIO_SISTEMA(idUsuarioSistema)
) ENGINE=InnoDB;

CREATE TABLE RUTINA (
  idRutina INT AUTO_INCREMENT PRIMARY KEY,
  idMiembro INT NOT NULL,
  idEntrenador INT NOT NULL,
  nombre VARCHAR(100) NOT NULL,
  descripcion TEXT NULL,
  fechaAsignacion DATE NOT NULL DEFAULT (CURRENT_DATE),
  estado VARCHAR(20) NOT NULL DEFAULT 'Activa',
  CONSTRAINT chk_rutina_estado CHECK (estado IN ('Activa','Finalizada')),
  CONSTRAINT fk_rutina_miembro FOREIGN KEY (idMiembro) REFERENCES MIEMBRO(idMiembro),
  CONSTRAINT fk_rutina_entrenador FOREIGN KEY (idEntrenador) REFERENCES USUARIO_SISTEMA(idUsuarioSistema)
) ENGINE=InnoDB;

CREATE TABLE DETALLE_RUTINA (
  idDetalleRutina INT AUTO_INCREMENT PRIMARY KEY,
  idRutina INT NOT NULL,
  ejercicio VARCHAR(100) NOT NULL,
  series INT NOT NULL,
  repeticiones INT NOT NULL,
  diaSemana VARCHAR(15) NULL,
  notas VARCHAR(255) NULL,
  CONSTRAINT chk_detalle_series CHECK (series > 0 AND repeticiones > 0),
  CONSTRAINT fk_detalle_rutina FOREIGN KEY (idRutina) REFERENCES RUTINA(idRutina)
) ENGINE=InnoDB;

CREATE TABLE ALERTA_RIESGO (
  idAlerta INT AUTO_INCREMENT PRIMARY KEY,
  idMiembro INT NOT NULL,
  fechaGeneracion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  frecuenciaHabitual DECIMAL(5,2) NOT NULL,
  frecuenciaActual DECIMAL(5,2) NOT NULL,
  porcentajeCaida DECIMAL(5,2) NOT NULL,
  prioridad VARCHAR(10) NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'Activa',
  alertaActivaMiembro INT GENERATED ALWAYS AS (IF(estado = 'Activa', idMiembro, NULL)) STORED,
  CONSTRAINT chk_alerta_frecuencias CHECK (frecuenciaHabitual >= 0 AND frecuenciaActual >= 0),
  CONSTRAINT chk_alerta_porcentaje CHECK (porcentajeCaida >= 0 AND porcentajeCaida <= 100),
  CONSTRAINT chk_alerta_prioridad CHECK (prioridad IN ('Alta','Media','Baja')),
  CONSTRAINT chk_alerta_estado CHECK (estado IN ('Activa','Atendida','Descartada')),
  CONSTRAINT uq_alerta_activa UNIQUE (alertaActivaMiembro),
  CONSTRAINT fk_alerta_miembro FOREIGN KEY (idMiembro) REFERENCES MIEMBRO(idMiembro)
) ENGINE=InnoDB;

CREATE TABLE SEGUIMIENTO (
  idSeguimiento INT AUTO_INCREMENT PRIMARY KEY,
  idAlerta INT NOT NULL,
  idUsuarioSistema INT NOT NULL,
  fechaContacto DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  medioContacto VARCHAR(20) NOT NULL,
  resultado VARCHAR(255) NOT NULL,
  CONSTRAINT chk_seg_medio CHECK (medioContacto IN ('Llamada','WhatsApp','Presencial','Otro')),
  CONSTRAINT fk_seg_alerta FOREIGN KEY (idAlerta) REFERENCES ALERTA_RIESGO(idAlerta),
  CONSTRAINT fk_seg_usuario FOREIGN KEY (idUsuarioSistema) REFERENCES USUARIO_SISTEMA(idUsuarioSistema)
) ENGINE=InnoDB;

-- 7.3 Índices
CREATE INDEX idx_asistencia_fecha ON ASISTENCIA (fecha);
CREATE INDEX idx_membresia_vencimiento ON MEMBRESIA (estado, fechaVencimiento);
CREATE INDEX idx_pago_fecha ON PAGO (fechaPago);
CREATE INDEX idx_alerta_estado ON ALERTA_RIESGO (estado, prioridad);

-- 7.4 Triggers
DELIMITER $$
CREATE TRIGGER trg_miembro_entrenador_bi BEFORE INSERT ON MIEMBRO FOR EACH ROW
BEGIN
  IF NEW.idEntrenador IS NOT NULL AND
     IFNULL((SELECT rol FROM USUARIO_SISTEMA WHERE idUsuarioSistema = NEW.idEntrenador), '') <> 'Entrenador' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El entrenador asignado al miembro debe tener rol Entrenador';
  END IF;
END$$

CREATE TRIGGER trg_miembro_entrenador_bu BEFORE UPDATE ON MIEMBRO FOR EACH ROW
BEGIN
  IF NEW.idEntrenador IS NOT NULL AND
     IFNULL((SELECT rol FROM USUARIO_SISTEMA WHERE idUsuarioSistema = NEW.idEntrenador), '') <> 'Entrenador' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El entrenador asignado al miembro debe tener rol Entrenador';
  END IF;
END$$

CREATE TRIGGER trg_rutina_entrenador_bi BEFORE INSERT ON RUTINA FOR EACH ROW
BEGIN
  IF IFNULL((SELECT rol FROM USUARIO_SISTEMA WHERE idUsuarioSistema = NEW.idEntrenador), '') <> 'Entrenador' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El usuario que elabora la rutina debe tener rol Entrenador';
  END IF;
END$$

CREATE TRIGGER trg_rutina_entrenador_bu BEFORE UPDATE ON RUTINA FOR EACH ROW
BEGIN
  IF IFNULL((SELECT rol FROM USUARIO_SISTEMA WHERE idUsuarioSistema = NEW.idEntrenador), '') <> 'Entrenador' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El usuario que elabora la rutina debe tener rol Entrenador';
  END IF;
END$$
DELIMITER ;

-- 7.5 Vista para el reporte de miembros en riesgo (RF-04)
CREATE VIEW V_MIEMBROS_EN_RIESGO AS
SELECT a.idAlerta, m.idMiembro, m.nombre, m.telefono,
       a.frecuenciaHabitual, a.frecuenciaActual, a.porcentajeCaida, a.prioridad, a.fechaGeneracion,
       (SELECT MAX(s.fecha) FROM ASISTENCIA s WHERE s.idMiembro = m.idMiembro) AS ultimaAsistencia
FROM ALERTA_RIESGO a
JOIN MIEMBRO m ON m.idMiembro = a.idMiembro
WHERE a.estado = 'Activa';
