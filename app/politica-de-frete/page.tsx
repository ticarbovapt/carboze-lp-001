import type { Metadata } from "next";
import Image from "next/image";
import LovableHeader from "@/components/LovableHeader";
import FloatingWhatsApp from "@/components/lovable/FloatingWhatsApp";
import { EMPRESA, SAC_WHATSAPP_EXIBICAO, WHATSAPP_URL } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Política de Frete e Entrega",
  description:
    "Frete grátis para todo o Brasil, prazo de postagem, rastreamento, atrasos, extravio e devolução dos pedidos CarboZé.",
  alternates: { canonical: "/politica-de-frete" },
};

const ATUALIZADA_EM = "6 de dezembro de 2026";

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-white/10 pt-7">
      <h2 className="font-[family-name:var(--font-basement)] text-lg font-extrabold uppercase text-limao">
        {titulo}
      </h2>
      <div className="mt-3 space-y-3 font-[family-name:var(--font-archivo)] text-[15px] leading-relaxed text-white/80">
        {children}
      </div>
    </section>
  );
}

function LinkSac() {
  return (
    <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-limao hover:underline">
      WhatsApp do SAC <span className="whitespace-nowrap">{SAC_WHATSAPP_EXIBICAO}</span>
    </a>
  );
}

export default function PoliticaDeFretePage() {
  return (
    <main className="flex min-h-dvh flex-col bg-verde-escuro">
      <LovableHeader hideNav />

      {/* pb-40: no fim da página o texto sobe acima da bolinha do WhatsApp */}
      <article className="mx-auto w-full max-w-2xl flex-1 px-5 pb-40 pt-28">
        <h1 className="font-[family-name:var(--font-basement)] text-3xl font-extrabold uppercase leading-tight text-white sm:text-4xl">
          Política de Frete e Entrega
        </h1>
        <p className="mt-2 font-[family-name:var(--font-archivo)] text-sm text-white/50">
          Última atualização: {ATUALIZADA_EM}
        </p>
        <p className="mt-6 font-[family-name:var(--font-archivo)] text-[15px] leading-relaxed text-white/80">
          Aqui explicamos como enviamos os pedidos feitos em carboze.com.br: prazos, rastreamento e o que fazer
          se algo sair do previsto.
        </p>

        <div className="mt-8 space-y-7">
          <Secao titulo="Frete grátis para todo o Brasil">
            <p>
              Os kits CarboZé vendidos no site têm frete grátis para qualquer endereço do Brasil. Não há cobrança
              de frete no checkout.
            </p>
          </Secao>

          <Secao titulo="Aprovação do pagamento">
            <p>Os prazos de envio começam a contar depois que o pagamento é aprovado:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <b className="text-white">Pix:</b> em geral, aprovado em poucos minutos.
              </li>
              <li>
                <b className="text-white">Cartão de crédito:</b> após a aprovação da operadora do cartão.
              </li>
              <li>
                <b className="text-white">Boleto</b> (quando disponível): até 3 dias úteis para a compensação
                bancária.
              </li>
            </ul>
          </Secao>

          <Secao titulo="Prazo de postagem">
            <p>
              Seu pedido é separado e entregue à transportadora em <b className="text-white">até 5 dias úteis</b>{" "}
              após a aprovação do pagamento. Dias úteis são de segunda a sexta-feira, exceto feriados nacionais.
            </p>
          </Secao>

          <Secao titulo="Envio e prazo de entrega">
            <p>
              Os pedidos são enviados por transportadoras parceiras, contratadas por meio da plataforma Melhor
              Envio.
            </p>
            <p>
              O tempo de transporte depende do CEP de destino e da transportadora, e começa a contar a partir da
              postagem. A previsão de entrega aparece no rastreamento do pedido. O prazo total é a soma do prazo de
              postagem com o tempo de transporte.
            </p>
          </Secao>

          <Secao titulo="Acompanhamento do pedido">
            <p>
              Logo após a compra, você recebe por e-mail a confirmação do pedido com o link de acompanhamento. Quando
              o pedido é despachado, o código de rastreio chega no mesmo e-mail.
            </p>
            <p>
              Não encontrou o e-mail? Confira a caixa de spam e as abas de promoções. Se não estiver lá, fale com a
              gente pelo <LinkSac />.
            </p>
          </Secao>

          <Secao titulo="Recebimento e endereço">
            <p>
              Confira se o endereço de entrega está completo e correto ao finalizar a compra (rua, número,
              complemento, bairro e CEP). Precisa corrigir? Fale com o SAC o quanto antes: depois da postagem, a
              alteração pode não ser possível.
            </p>
            <p>
              A transportadora faz tentativas de entrega no endereço informado. Se o pedido voltar para nós por
              endereço incorreto, incompleto ou ausência de quem receba, entramos em contato pelo e-mail ou WhatsApp
              do pedido para confirmar o endereço e combinar um novo envio.
            </p>
          </Secao>

          <Secao titulo="Atraso, extravio ou produto danificado">
            <p>
              Se a entrega passar da previsão ou o rastreamento ficar parado, fale com o SAC. Nós acionamos a
              transportadora e acompanhamos o caso até a solução.
            </p>
            <p>
              Se o pedido for extraviado ou chegar danificado ou com a embalagem violada, você escolhe entre{" "}
              <b className="text-white">receber um novo envio sem custo</b> ou{" "}
              <b className="text-white">o reembolso integral do valor pago</b>. Para produto danificado, mande fotos
              da embalagem e do produto pelo <LinkSac /> para agilizar o atendimento.
            </p>
          </Secao>

          <Secao titulo="Compras pelo Mercado Livre">
            <p>
              Os produtos CarboZé também são vendidos no Mercado Livre. Pedidos feitos lá são enviados e acompanhados
              pelo próprio Mercado Livre e seguem as regras de entrega e devolução da plataforma.
            </p>
          </Secao>

          <Secao titulo="Direito de arrependimento">
            <p>
              Em compras pela internet, você pode desistir do pedido em até 7 dias corridos a partir do recebimento,
              conforme o art. 49 do Código de Defesa do Consumidor. Nesse caso, a devolução não tem custo para você e
              o valor pago é reembolsado integralmente. Para solicitar, fale com o SAC.
            </p>
          </Secao>

          <Secao titulo="Atendimento">
            <p>
              Dúvidas sobre o seu pedido ou a entrega? Fale com o SAC CarboZé pelo <LinkSac />.
            </p>
          </Secao>

          <Secao titulo="Quem vende">
            <p>
              {EMPRESA.razaoSocial}
              <br />
              CNPJ {EMPRESA.cnpj}
              <br />
              {EMPRESA.endereco}
            </p>
          </Secao>
        </div>
      </article>

      <footer className="border-t border-white/10 py-6">
        <div className="mx-auto flex max-w-2xl flex-col items-start gap-2 px-5 sm:flex-row sm:items-center sm:justify-between">
          <Image src="/logo-header.png" alt="CarboZé" width={1147} height={198} className="h-6 w-auto opacity-60" />
          <p className="font-[family-name:var(--font-archivo)] text-xs text-white/60">
            {EMPRESA.razaoSocial} · CNPJ {EMPRESA.cnpj}
          </p>
        </div>
      </footer>

      <FloatingWhatsApp />
    </main>
  );
}
