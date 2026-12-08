-- =====================================================================
-- Migração 2/2: cadastro inicial dos profissionais.
-- Nomes e especialidades transcritos das artes do site (assets/especialistas)
-- e da lista enviada pela clínica. Pode rodar de novo: não duplica nomes.
-- Os profissionais sem foto aparecem com as iniciais até receberem uma.
-- =====================================================================
insert into public.professionals (name, specialty, photo_url, sort_order)
select v.name, v.specialty, v.photo_url, v.sort_order
from (values
  ('Dra. Maria Júlia Soares',      'Odontopediatra',                                                   'assets/especialistas/rosto/especialista-01.jpg',  10),
  ('Jordana Ingrett',              'Estética e gerenciamento de pele',                                 'assets/especialistas/rosto/especialista-02.jpg',  20),
  ('Dra. Ana Paula Barroso',       'Clínica geral e odontopediatria',                                  'assets/especialistas/rosto/especialista-03.jpg',  30),
  ('Dr. Marcelo Zanini',           'Cardiologista',                                                    'assets/especialistas/rosto/especialista-04.jpg',  40),
  ('Dr. Tulio Ribeiro',            'Ortopedista',                                                      'assets/especialistas/rosto/especialista-05.jpg',  50),
  ('Dra. Marta André',             'Psicóloga e neuropsicóloga, especialista em ABA',                  'assets/especialistas/rosto/especialista-06.jpg',  60),
  ('Dra. Gizele Lopes',            'Cardiologista, cardiologia do esporte e tratamento de obesidade',  'assets/especialistas/rosto/especialista-07.jpg',  70),
  ('Dr. Ithallo Pamplona',         'Cardiologista',                                                    'assets/especialistas/rosto/especialista-08.jpg',  80),
  ('Dra. Ana Luísa Marques',       'Endocrinologia',                                                   'assets/especialistas/rosto/especialista-09.jpg',  90),
  ('Dr. João Gonçalves G. Junior', 'Geriatra',                                                         'assets/especialistas/rosto/especialista-10.jpg', 100),
  ('Dra. Estefany Almeida',        'Dentística restauradora',                                          'assets/especialistas/rosto/especialista-11.jpg', 110),
  ('Dra. Júlia Borelli',           'Nutricionista',                                                    'assets/especialistas/rosto/especialista-12.jpg', 120),
  ('Karla Caixeta',                'Saúde integrativa',                                                'assets/especialistas/rosto/especialista-13.jpg', 130),
  ('Dra. Kawanna Robertha',        'Psicóloga',                                                        'assets/especialistas/rosto/especialista-14.jpg', 140),
  ('Dra. Carolina Barroso',        'Ginecologista',                                                    'assets/especialistas/rosto/especialista-15.jpg', 150),
  ('Dr. Adão José',                'Ginecologista',                                                    'assets/especialistas/rosto/especialista-16.jpg', 160),
  ('Dra. Viviane Magalhães',       'Pediatra',                                                         'assets/especialistas/rosto/especialista-17.jpg', 170),
  ('Dra. Isabella Conrado',        'Cirurgiã-dentista, especialista em radiologia odontológica e imaginologia', 'assets/especialistas/rosto/especialista-18.jpg', 180),
  ('Dra. Ana Cecília',             'Pneumologista',                                                    'assets/especialistas/rosto/especialista-19.jpg', 190),
  ('Dra. Mariany Karolina',        'Biomédica especialista em estética',                               'assets/especialistas/rosto/especialista-20.jpg', 200),
  -- Novos (lista e artes "Atendimentos da semana" enviadas pela clínica, 07/12/2026)
  ('Dra. Vanessa Moura',           'Dermatologia',                 'assets/especialistas/rosto/vanessa-moura.jpg',      210),
  ('Dra. Cinthia Sousa',           'Ortodontista',                 'assets/especialistas/rosto/cinthia-sousa.jpg',      220),
  ('Dra. Rafaella Santos',         'Odontologia geral e prótese',  'assets/especialistas/rosto/rafaella-santos.jpg',    230),
  ('Giovana Bernardino',           'Neuropsicopedagoga',           'assets/especialistas/rosto/giovana-bernardino.jpg', 240),
  ('Dr. Estevão Meirelles',        'Psiquiatria',                  'assets/especialistas/rosto/estevao-meirelles.jpg',  250),
  ('Dra. Jessica',                 'Oftalmologista',               null, 260),
  -- Especialidade a completar (pode ser feito depois na tela Gestão de profissionais)
  ('Dra. Marcella',                '',                             null, 270),
  ('Dra. Giovana Tassinari',       '',                             null, 280),
  ('Dr. Kesley',                   '',                             null, 290),
  ('Dr. Diogo',                    '',                             null, 300)
) as v(name, specialty, photo_url, sort_order)
where not exists (
  select 1 from public.professionals p where lower(p.name) = lower(v.name)
);
