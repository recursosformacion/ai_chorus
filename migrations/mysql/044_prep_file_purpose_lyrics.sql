-- Migration 044: tipo de archivo «Letra» en la preparación.
--
-- El alta de obras permite adjuntar la letra de la obra; se amplía el enum
-- conservando todos los valores anteriores. No modifica datos existentes.
ALTER TABLE preparation_work_files
MODIFY COLUMN purpose ENUM(
        'score',
        'part',
        'audio',
        'video',
        'midi',
        'reference',
        'lyrics',
        'other'
    ) NOT NULL DEFAULT 'other';
