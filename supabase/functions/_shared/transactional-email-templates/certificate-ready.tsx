/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'Justmed'
const BRAND_COLOR = '#1B4D80'
const ACCENT_COLOR = '#08D261'

interface CertificateReadyProps {
  name?: string
  pdfUrl?: string
  orderId?: string
}

const CertificateReadyEmail = ({ name, pdfUrl, orderId }: CertificateReadyProps) => {
  const firstName = name ? name.split(' ')[0] : 'Paciente'
  return (
    <Html lang="pt-BR" dir="ltr">
      <Head />
      <Preview>Seu atestado médico está pronto - {SITE_NAME}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={header}>
            <Heading style={h1}>{SITE_NAME}</Heading>
          </Section>

          <Heading style={h2}>Olá, {firstName}! ✅</Heading>
          <Text style={text}>
            Seu atestado médico foi <strong>aprovado e está disponível</strong> para download.
            Basta clicar no botão abaixo para acessar o documento em PDF.
          </Text>

          {pdfUrl && (
            <Section style={{ textAlign: 'center', margin: '32px 0' }}>
              <Button href={pdfUrl} style={button}>
                Baixar Atestado (PDF)
              </Button>
            </Section>
          )}

          {orderId && (
            <Text style={smallText}>
              Número do pedido: <strong>{orderId.slice(0, 8).toUpperCase()}</strong>
            </Text>
          )}

          <Hr style={hr} />

          <Text style={text}>
            <strong>Como validar:</strong> O documento possui QR Code e link de validação
            pública. Empregadores e instituições podem confirmar a autenticidade do atestado
            informando o CPF.
          </Text>

          <Text style={smallText}>
            Em caso de dúvidas, responda este e-mail ou entre em contato pelo nosso WhatsApp.
          </Text>

          <Hr style={hr} />
          <Text style={footer}>
            {SITE_NAME} — Telemedicina<br />
            Este e-mail foi enviado porque você solicitou um atestado em nossa plataforma.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: CertificateReadyEmail,
  subject: 'Seu atestado médico está pronto ✅',
  displayName: 'Atestado pronto',
  previewData: {
    name: 'João Silva',
    pdfUrl: 'https://example.com/atestado.pdf',
    orderId: 'abcd1234-ef56-7890',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 }
const container = { maxWidth: '560px', margin: '0 auto', padding: '24px' }
const header = { borderBottom: `3px solid ${BRAND_COLOR}`, paddingBottom: '12px', marginBottom: '24px' }
const h1 = { color: BRAND_COLOR, fontSize: '24px', fontWeight: 'bold', margin: 0 }
const h2 = { color: '#111111', fontSize: '20px', fontWeight: 'bold', margin: '0 0 16px' }
const text = { color: '#333333', fontSize: '15px', lineHeight: '1.6', margin: '0 0 16px' }
const smallText = { color: '#666666', fontSize: '13px', lineHeight: '1.5', margin: '8px 0' }
const button = {
  backgroundColor: ACCENT_COLOR,
  color: '#ffffff',
  padding: '14px 28px',
  borderRadius: '8px',
  fontSize: '16px',
  fontWeight: 'bold',
  textDecoration: 'none',
  display: 'inline-block',
}
const hr = { borderColor: '#e5e5e5', margin: '24px 0' }
const footer = { color: '#999999', fontSize: '12px', lineHeight: '1.5', margin: '16px 0 0', textAlign: 'center' as const }
