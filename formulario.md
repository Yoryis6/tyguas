# FORMULARIO DE REGISTRO DE MIEMBROS
## Grupo de Ciclismo MTB

**Archivo:** `formulario.md`  
**Tipo:** Especificación funcional y técnica  
**Versión:** 1.0  
**Idioma:** Español  
**Objetivo:** Definir el formulario de inscripción y registro de nuevos integrantes de un grupo de ciclismo de montaña (MTB).

---

# 1. OBJETIVO DEL FORMULARIO

Desarrollar un formulario web que permita registrar nuevos miembros del grupo de ciclismo MTB, recopilar sus datos personales, información de contacto, experiencia deportiva, características de su bicicleta y preferencias de participación.

El formulario debe ofrecer una experiencia sencilla, moderna, intuitiva y adaptable a dispositivos móviles.

La información recopilada permitirá:

- Crear un registro de cada integrante.
- Conocer el nivel de experiencia de los ciclistas.
- Organizar rutas según el nivel físico y técnico.
- Mantener contactos de emergencia.
- Conocer las características de las bicicletas.
- Coordinar salidas, entrenamientos y eventos.
- Facilitar la comunicación entre los integrantes.

# 2. ESTRUCTURA DEL FORMULARIO

El formulario estará dividido en ocho secciones.

## SECCIÓN 1. INFORMACIÓN PERSONAL

| Campo | Tipo | Obligatorio |
|---|---|---|
| Nombres | Texto | Sí |
| Apellidos | Texto | Sí |
| Tipo de documento | Selector | Sí |
| Número de documento | Texto | Sí |
| Fecha de nacimiento | Fecha | Sí |
| Edad | Calculada automáticamente | No |
| Género | Selector | No |
| Ciudad | Texto | Sí |
| Departamento | Selector o texto | Sí |
| País | Selector | Sí |

**Opciones para tipo de documento:**
- Cédula de ciudadanía.
- Tarjeta de identidad.
- Cédula de extranjería.
- Pasaporte.
- Otro.

**Opciones para género (opcional):**
- Masculino.
- Femenino.
- No deseo especificarlo.

Si el integrante es menor de edad, solicitar adicionalmente la información del padre, madre o representante legal y su autorización expresa.

## SECCIÓN 2. INFORMACIÓN DE CONTACTO

| Campo | Tipo | Obligatorio |
|---|---|---|
| Número de celular | Teléfono | Sí |
| Correo electrónico | Email | Sí |
| Número de WhatsApp | Teléfono | No |
| Usuario de Instagram | Texto | No |
| Usuario de Facebook | Texto | No |
| Medio de contacto preferido | Selector | Sí |

**Opciones de contacto preferido:**
- WhatsApp.
- Llamada telefónica.
- Correo electrónico.

Validaciones:
- Validar formato del correo electrónico.
- Validar longitud y formato del teléfono según el país.
- Evitar registros duplicados mediante correo electrónico o documento, según las reglas de privacidad y administración.

## SECCIÓN 3. CONTACTO DE EMERGENCIA

Información necesaria para situaciones que requieran contactar a una persona de confianza durante una actividad deportiva.

| Campo | Tipo | Obligatorio |
|---|---|---|
| Nombre completo | Texto | Sí |
| Parentesco o relación | Texto | Sí |
| Número de contacto | Teléfono | Sí |
| Contacto alternativo | Teléfono | No |

Incluir una nota:

"Esta información será utilizada exclusivamente para situaciones de emergencia relacionadas con las actividades del grupo."

## SECCIÓN 4. INFORMACIÓN DEPORTIVA Y EXPERIENCIA MTB

| Campo | Tipo | Obligatorio |
|---|---|---|
| ¿Practicas ciclismo actualmente? | Sí/No | Sí |
| Tiempo practicando ciclismo | Selector | Sí |
| Nivel de experiencia | Selector | Sí |
| Frecuencia de entrenamiento | Selector | Sí |
| Distancia habitual recorrida | Selector | No |
| Tipo de terreno preferido | Selección múltiple | Sí |
| ¿Has participado en competencias? | Sí/No | Sí |
| ¿Has realizado rutas de montaña? | Sí/No | Sí |

**Tiempo practicando ciclismo:**
- Estoy comenzando.
- Menos de 6 meses.
- Entre 6 meses y 1 año.
- Entre 1 y 3 años.
- Más de 3 años.

**Nivel de experiencia:**
- Principiante: estoy aprendiendo.
- Intermedio: tengo experiencia en rutas MTB.
- Avanzado: realizo rutas exigentes.
- Competitivo: participo en competencias.

**Frecuencia de entrenamiento:**
- Una vez por semana.
- Dos veces por semana.
- Tres o cuatro veces por semana.
- Más de cuatro veces por semana.
- Ocasionalmente.

**Tipo de terreno preferido:**
- Senderos naturales.
- Montaña.
- Caminos rurales.
- Trochas.
- Descensos técnicos.
- Ascensos exigentes.
- Rutas mixtas.

## SECCIÓN 5. INFORMACIÓN DE LA BICICLETA

| Campo | Tipo | Obligatorio |
|---|---|---|
| Marca de bicicleta | Texto | Sí |
| Modelo | Texto | No |
| Tipo de bicicleta | Selector | Sí |
| Rodada | Selector | Sí |
| Material del marco | Selector | No |
| Tipo de frenos | Selector | Sí |
| Suspensión | Selector | Sí |
| Fotografía de bicicleta | Carga de archivo | No |

**Tipo de bicicleta:**
- MTB rígida (Hardtail).
- MTB doble suspensión.
- XC.
- Trail.
- Enduro.
- Downhill.
- Eléctrica (E-MTB).
- Otra.

**Rodada:**
- 26 pulgadas.
- 27.5 pulgadas.
- 29 pulgadas.
- Otra.

**Tipo de frenos:**
- Disco hidráulico.
- Disco mecánico.
- V-Brake.
- Otro.

**Suspensión:**
- Rígida.
- Delantera.
- Doble suspensión.

## SECCIÓN 6. SEGURIDAD Y CONDICIONES PARA LAS RUTAS

Esta sección busca conocer necesidades relevantes para organizar las actividades deportivas.

| Campo | Tipo | Obligatorio |
|---|---|---|
| ¿Cuentas con casco de ciclismo? | Sí/No | Sí |
| ¿Cuentas con guantes? | Sí/No | No |
| ¿Cuentas con hidratación? | Sí/No | Sí |
| ¿Cuentas con kit de herramientas? | Sí/No | No |
| ¿Cuentas con luces? | Sí/No | No |
| ¿Tienes alguna consideración de salud relevante para las rutas? | Sí/No/Prefiero no responder | Sí |
| Información adicional de seguridad | Texto largo | No |

No solicitar diagnósticos médicos ni historiales clínicos completos. Si el integrante desea informar alguna consideración importante para su participación segura, podrá hacerlo voluntariamente.

## SECCIÓN 7. DISPONIBILIDAD Y PREFERENCIAS

| Campo | Tipo | Obligatorio |
|---|---|---|
| Días disponibles | Selección múltiple | Sí |
| Horario preferido | Selector | Sí |
| Distancia preferida | Selector | Sí |
| Tipo de actividad | Selección múltiple | Sí |
| ¿Deseas participar en competencias? | Sí/No/Tal vez | No |
| ¿Cómo conociste el grupo? | Selector | No |

**Días disponibles:**
- Lunes.
- Martes.
- Miércoles.
- Jueves.
- Viernes.
- Sábado.
- Domingo.

**Horario:**
- Madrugada.
- Mañana.
- Tarde.
- Noche.

**Distancia preferida:**
- Menos de 15 km.
- Entre 15 y 30 km.
- Entre 30 y 50 km.
- Entre 50 y 80 km.
- Más de 80 km.
- Depende de la ruta.

**Tipo de actividad:**
- Salidas recreativas.
- Entrenamientos.
- Rutas de montaña.
- Competencias.
- Eventos y encuentros.
- Integración del grupo.

## SECCIÓN 8. AUTORIZACIONES Y CONFIRMACIÓN

Antes de enviar el formulario, presentar las siguientes autorizaciones:

**1. Tratamiento de datos personales**

Checkbox obligatorio:

"Autorizo el tratamiento de mis datos personales conforme a la Ley 1581 de 2012 y demás disposiciones aplicables en Colombia, de acuerdo con la política de tratamiento de datos personales del grupo."

Incluir enlace a la política de privacidad.

**2. Normas de convivencia**

Checkbox obligatorio:

"Declaro que conozco y acepto las normas de convivencia, respeto y comportamiento establecidas por el grupo MTB."

**3. Reconocimiento de riesgos deportivos**

Checkbox obligatorio:

"Declaro conocer que el ciclismo de montaña es una actividad deportiva que implica riesgos asociados al terreno, las condiciones climáticas y las circunstancias propias de cada recorrido. Me comprometo a seguir las indicaciones de seguridad y a utilizar los elementos de protección correspondientes."

**4. Uso de fotografías**

Checkbox opcional:

"Autorizo el uso de fotografías y videos en los que aparezca durante las actividades del grupo, para publicaciones relacionadas con sus actividades deportivas y redes sociales."

**5. Confirmación de información**

Checkbox obligatorio:

"Confirmo que la información suministrada es correcta y autorizo su utilización para los fines relacionados con mi inscripción y participación en el grupo."

**6. Menores de edad**

Cuando el solicitante sea menor de 18 años, deberá solicitarse la autorización verificable de su representante legal, incluyendo:

- Nombre completo del representante.
- Tipo y número de documento.
- Teléfono de contacto.
- Correo electrónico.
- Relación con el menor.
- Aceptación expresa de la participación del menor.
- Autorización para el tratamiento de sus datos personales conforme a las reglas especiales aplicables.

La autorización de fotografías deberá ser independiente.

---

# 3. BOTONES Y ACCIONES

Al final del formulario deben aparecer:

- **Registrar miembro:** Envía la información.
- **Limpiar formulario:** Restablece los campos, previa confirmación.
- **Volver:** Permite regresar a la página anterior.

# 4. VALIDACIONES DEL SISTEMA

Implementar las siguientes validaciones:

1. Los campos obligatorios no pueden quedar vacíos.
2. Validar el formato de los correos electrónicos.
3. Validar los números telefónicos.
4. Validar la fecha de nacimiento.
5. Calcular la edad automáticamente cuando corresponda.
6. Detectar registros duplicados.
7. Verificar que las autorizaciones obligatorias estén aceptadas.
8. Validar los formatos y tamaños de las fotografías.
9. Evitar el envío repetido del formulario.
10. Mostrar mensajes de error específicos por campo.

# 5. COMPORTAMIENTO DESPUÉS DEL REGISTRO

Cuando el registro sea exitoso:

- Mostrar una pantalla de confirmación.
- Mostrar el mensaje: "¡Tu registro ha sido recibido! Gracias por querer formar parte de nuestra comunidad MTB."
- Generar un identificador único para el registro.
- Guardar la fecha y hora de inscripción.
- Establecer el estado inicial del miembro como "Pendiente de aprobación".
- Notificar al administrador si existe un sistema de notificaciones configurado.
- Permitir regresar al sitio web.

Estados de registro:

- Pendiente de aprobación.
- Aprobado.
- Rechazado.
- Inactivo.

# 6. MODELO DE DATOS PROPUESTO

El sistema debe contemplar una estructura equivalente a la siguiente:

```json
{
  "id": "UUID",
  "status": "pending",
  "personal": {
    "first_name": "",
    "last_name": "",
    "document_type": "",
    "document_number": "",
    "birth_date": "",
    "gender": "",
    "city": "",
    "department": "",
    "country": ""
  },
  "contact": {
    "phone": "",
    "email": "",
    "whatsapp": "",
    "preferred_contact": ""
  },
  "emergency_contact": {
    "name": "",
    "relationship": "",
    "phone": ""
  },
  "cycling": {
    "experience": "",
    "experience_level": "",
    "training_frequency": "",
    "preferred_terrain": [],
    "competition_experience": false
  },
  "bicycle": {
    "brand": "",
    "model": "",
    "type": "",
    "wheel_size": "",
    "brakes": "",
    "suspension": ""
  },
  "safety": {
    "helmet": true,
    "gloves": false,
    "hydration": true,
    "tools": false,
    "lights": false,
    "relevant_considerations": ""
  },
  "availability": {
    "days": [],
    "schedule": "",
    "preferred_distance": "",
    "activities": []
  },
  "consents": {
    "privacy_policy": false,
    "group_rules": false,
    "risk_acknowledgement": false,
    "photo_authorization": false,
    "information_confirmation": false,
    "guardian_authorization": false
  },
  "created_at": "",
  "updated_at": ""
}
```

Los valores del ejemplo son ilustrativos. La implementación deberá adaptar los campos a las respuestas reales y evitar almacenar información innecesaria.

# 7. REQUISITOS DE DISEÑO UX/UI

El formulario debe tener una apariencia profesional, deportiva y moderna.

Características:

- Diseño responsive.
- Adaptación a celulares, tablets y computadores.
- Secciones visualmente diferenciadas.
- Indicador de progreso.
- Navegación entre secciones.
- Mensajes de validación visibles.
- Etiquetas descriptivas en todos los campos.
- Contraste adecuado.
- Campos fáciles de utilizar desde dispositivos móviles.
- Indicadores de campos obligatorios.
- Confirmación antes de abandonar un formulario con información sin guardar.

Se recomienda utilizar un formulario por pasos (Multi-Step Form), evitando mostrar todos los campos simultáneamente.

# 8. REQUISITOS DE SEGURIDAD Y PRIVACIDAD

La implementación debe contemplar:

- Validación tanto en frontend como en backend.
- Protección contra envíos automatizados y spam.
- Comunicación segura mediante HTTPS.
- Protección de los datos almacenados.
- Control de acceso a los registros.
- Restricción de acceso a información de emergencia.
- Política de retención y eliminación de datos.
- Gestión de autorizaciones y revocaciones.
- Tratamiento especial de datos de menores de edad.
- No publicar información personal de los miembros.

Aplicar la Ley 1581 de 2012, el Decreto 1074 de 2015 y las demás disposiciones colombianas que resulten aplicables.

El texto de autorizaciones debe ser revisado jurídicamente antes de poner el formulario en producción.

# 9. INSTRUCCIONES PARA CLAUDE

Claude debe leer este documento antes de implementar el formulario.

**Instrucciones obligatorias:**

1. Analizar la estructura actual del proyecto.
2. Identificar el framework, lenguaje y arquitectura utilizados.
3. Identificar el sistema de almacenamiento o base de datos existente.
4. Revisar los componentes de diseño y estilos actuales.
5. Integrar el formulario respetando la identidad visual del sitio.
6. No modificar funcionalidades existentes que no estén relacionadas con esta implementación.
7. Crear componentes reutilizables cuando corresponda.
8. Implementar validaciones de frontend y backend.
9. Integrar el almacenamiento de registros con la arquitectura existente.
10. Implementar el flujo de aprobación de miembros.
11. Incorporar medidas de seguridad y privacidad.
12. Verificar el funcionamiento en dispositivos móviles.
13. Ejecutar pruebas de validación y envío.
14. Documentar los archivos creados y modificados.

**Importante:** No asumir que existe una base de datos, API, sistema de autenticación o panel administrativo. Primero inspeccionar el proyecto y proponer la integración compatible con su arquitectura.

# 10. CRITERIOS DE ACEPTACIÓN

La implementación se considerará completa cuando:

- El formulario permita registrar correctamente un nuevo miembro.
- Todas las secciones funcionen.
- Las validaciones estén implementadas.
- Los registros puedan almacenarse.
- Se detecten registros duplicados.
- Las autorizaciones sean verificables.
- Los menores de edad tengan un proceso de autorización adecuado.
- Exista confirmación de registro.
- El administrador pueda gestionar los estados de inscripción, con acceso restringido.
- El diseño sea responsive.
- Se haya probado el flujo completo de registro.

---

**FIN DEL DOCUMENTO**

Nombre del archivo: `formulario.md`  
Proyecto: Registro de miembros de un grupo de ciclismo MTB.