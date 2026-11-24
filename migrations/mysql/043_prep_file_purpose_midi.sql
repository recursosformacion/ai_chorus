-- Migration 043: tipos de archivo de preparación (MIDI y referencia).
--
-- El alta de obras desde la interfaz clasifica los ficheros adjuntos; hasta
-- ahora el enum sólo admitía score/part/audio/video/other y un MIDI acababa
-- guardado como "other". Se amplía el enum para conservar el tipo real.
-- No modifica datos existentes (los valores previos siguen siendo válidos).
ALTER TABLE preparation_work_files
MODIFY COLUMN purpose ENUM(
        'score',
        'part',
        'audio',
        'video',
        'midi',
        'reference',
        'other'
    ) NOT NULL DEFAULT 'other';