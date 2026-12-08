-- Le déclencheur BEFORE INSERT remplace toujours cette valeur par la référence séquentielle.
-- Le défaut vide permet à l'API de ne pas fournir de référence, sans autoriser sa saisie directe.
alter table public.interventions alter column reference set default '';