
CREATE TABLE public.doctors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  crm text NOT NULL,
  estado text NOT NULL,
  cidade text,
  endereco text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read doctors" ON public.doctors FOR SELECT TO public USING (true);

INSERT INTO public.doctors (nome, crm, estado, endereco) VALUES
('NAIR NELMA ROCHA CAMPOS DA SILVA', 'CRM 2347 MA', 'MA', 'Avenida Bernardo Sayao, 1172 - Tres Poderes - Imperatriz/MA, CEP: 65.903-250'),
('CARLOS EDUARDO MENDES RIBEIRO', 'CRM 5284 GO', 'GO', 'Rua 9, 456 - Setor Oeste - Goiania/GO, CEP: 74.110-100'),
('FERNANDA BEATRIZ COSTA ALMEIDA', 'CRM 8731 SP', 'SP', 'Rua Augusta, 2034 - Consolacao - Sao Paulo/SP, CEP: 01.413-100'),
('RICARDO JOSE SANTOS OLIVEIRA', 'CRM 4521 RJ', 'RJ', 'Avenida das Americas, 3150 - Barra da Tijuca - Rio de Janeiro/RJ, CEP: 22.640-102'),
('PATRICIA HELENA SOUZA LIMA', 'CRM 6293 MG', 'MG', 'Rua dos Guajajaras, 910 - Centro - Belo Horizonte/MG, CEP: 30.180-100'),
('MARCELO AUGUSTO FERREIRA NETO', 'CRM 3847 RS', 'RS', 'Avenida Ipiranga, 6681 - Partenon - Porto Alegre/RS, CEP: 90.619-900'),
('JULIANA MARIA PEREIRA BARROS', 'CRM 7156 PR', 'PR', 'Rua XV de Novembro, 1200 - Centro - Curitiba/PR, CEP: 80.060-000'),
('ANDERSON LUIZ CARVALHO DIAS', 'CRM 2938 SC', 'SC', 'Avenida Beira Mar Norte, 2500 - Centro - Florianopolis/SC, CEP: 88.015-200'),
('ROBERTA CRISTINA ALVES MOURA', 'CRM 5612 BA', 'BA', 'Avenida Tancredo Neves, 1632 - Caminho das Arvores - Salvador/BA, CEP: 41.820-020'),
('GUSTAVO HENRIQUE LOPES MARTINS', 'CRM 4085 PE', 'PE', 'Rua do Hospicio, 859 - Boa Vista - Recife/PE, CEP: 50.060-080'),
('CAMILA RODRIGUES DA SILVA', 'CRM 3214 CE', 'CE', 'Avenida Santos Dumont, 3131 - Aldeota - Fortaleza/CE, CEP: 60.150-162'),
('THIAGO EMANUEL COSTA BRAGA', 'CRM 1876 PA', 'PA', 'Avenida Nazare, 871 - Nazare - Belem/PA, CEP: 66.035-170'),
('LUCIANA MARIA FONSECA RAMOS', 'CRM 6734 DF', 'DF', 'SGAS 915 Lote 69/70 - Asa Sul - Brasilia/DF, CEP: 70.390-150'),
('FABIO RICARDO MONTEIRO PINTO', 'CRM 2453 AM', 'AM', 'Avenida Djalma Batista, 2100 - Chapada - Manaus/AM, CEP: 69.050-010'),
('ADRIANA SOUZA CAVALCANTE', 'CRM 5189 ES', 'ES', 'Avenida Nossa Senhora da Penha, 2190 - Santa Lucia - Vitoria/ES, CEP: 29.056-085'),
('RAFAEL ANTONIO NOGUEIRA SILVA', 'CRM 3672 MS', 'MS', 'Rua 14 de Julho, 1880 - Centro - Campo Grande/MS, CEP: 79.004-393'),
('DANIELA CRISTINA BORGES TAVARES', 'CRM 4927 MT', 'MT', 'Avenida Historiador Rubens de Mendonca, 3920 - Bosque da Saude - Cuiaba/MT, CEP: 78.050-000'),
('MARCOS VINICIUS TEIXEIRA ROCHA', 'CRM 1543 PI', 'PI', 'Rua Desembargador Freitas, 1600 - Centro - Teresina/PI, CEP: 64.001-040'),
('RENATA APARECIDA GOMES SANTOS', 'CRM 7891 RN', 'RN', 'Avenida Senador Salgado Filho, 1787 - Lagoa Nova - Natal/RN, CEP: 59.056-000'),
('LEONARDO JOSE RIBEIRO CAMPOS', 'CRM 2816 PB', 'PB', 'Avenida Epitacio Pessoa, 1260 - Estados - Joao Pessoa/PB, CEP: 58.030-000'),
('VANESSA MARIA DUARTE ARAUJO', 'CRM 6348 AL', 'AL', 'Rua Jangadeiros Alagoanos, 1340 - Pajucara - Maceio/AL, CEP: 57.030-000'),
('BRUNO FELIPE CASTRO LIMA', 'CRM 4173 SE', 'SE', 'Avenida Beira Mar, 2000 - 13 de Julho - Aracaju/SE, CEP: 49.020-010'),
('SIMONE HELENA VIEIRA COSTA', 'CRM 5527 TO', 'TO', 'Quadra 104 Sul Rua SE 09, Lote 36 - Plano Diretor Sul - Palmas/TO, CEP: 77.020-014'),
('DIEGO FERNANDO MACHADO REIS', 'CRM 3095 RO', 'RO', 'Avenida Carlos Gomes, 2580 - Centro - Porto Velho/RO, CEP: 76.801-114'),
('ALINE PATRICIA NUNES FREITAS', 'CRM 1428 AC', 'AC', 'Rua Rui Barbosa, 450 - Centro - Rio Branco/AC, CEP: 69.900-084'),
('EDUARDO LUIS MENDONCA PIRES', 'CRM 2761 AP', 'AP', 'Avenida FAB, 1120 - Central - Macapa/AP, CEP: 68.906-000'),
('CARLA REGINA BATISTA MOREIRA', 'CRM 3582 RR', 'RR', 'Rua Coronel Pinto, 241 - Centro - Boa Vista/RR, CEP: 69.301-150');
