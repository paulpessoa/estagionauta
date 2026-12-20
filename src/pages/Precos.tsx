import { useState, useEffect } from 'react'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Star, Zap, Crown, Sparkles, Loader2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useCredits } from '../hooks/useCredits'
import { useToast } from '../hooks/use-toast'
import { apiClient } from '../lib/apiClient'
import { useNavigate } from 'react-router-dom'


const plans = [
  {
    id: 'gratuito',
    name: 'Gratuito',
    icon: Star,
    credits: 5,
    price: 0,
    originalPrice: 0,
    popular: false,
    description: '5 créditos grátis, uma única vez, no cadastro'
  },
  {
    id: 'cosmonauta',
    name: 'Cosmonauta',
    icon: Zap,
    credits: 30,
    price: 5.97,
    originalPrice: 9.90,
    popular: true,
    description: '30 créditos avulsos'
  },
  {
    id: 'astronauta',
    name: 'Astronauta',
    icon: Crown,
    credits: 90,
    price: 14.97,
    originalPrice: 24.90,
    popular: false,
    description: '90 créditos avulsos'
  }
]



export default function Precos() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { credits } = useCredits()
  const { toast } = useToast()
  const [loading, setLoading] = useState<string | null>(null)

  useEffect(() => {
    if (user) {
      navigate('/creditos', { replace: true })
    }
  }, [user, navigate])

  const handlePurchase = async (planId: string) => {
    if (!user) {
      toast({
        title: "Login necessário",
        description: "Você precisa estar logado para comprar créditos.",
        variant: "destructive",
      })
      return
    }

    setLoading(planId)
    try {
      // Criar checkout session no backend Hono
      const { url } = await apiClient.post<{ url: string }>('/api/stripe/checkout', { planId })
      
      // Redirecionar para Stripe Checkout
      if (url) {
        window.location.href = url
      } else {
        throw new Error('URL de checkout não foi retornada')
      }
    } catch (error: any) {
      console.error('Erro na compra:', error)
      toast({
        title: "Erro na compra",
        description: error.message || "Não foi possível processar sua compra. Tente novamente.",
        variant: "destructive",
      })
    } finally {
      setLoading(null)
    }
  }


  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Planos e Preços
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto">
            Acelere sua carreira e otimize sua busca por estágio com o poder da Inteligência Artificial.
          </p>
          
          {user && credits && (
            <div className="inline-flex items-center space-x-2 bg-white dark:bg-gray-800 rounded-lg px-4 py-2 shadow-sm border">
              <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
              <span className="text-sm font-medium">
                Seus créditos atuais: {credits.credits}
              </span>
            </div>
          )}
        </div>

        <div>
          <div className="text-center mb-8">
            <p className="text-sm text-muted-foreground">
              Cada análise de currículo custa 3 créditos • Créditos comprados valem por 2 meses
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {plans.map((plan) => (
              <Card 
                key={plan.id}
                className={`relative flex flex-col justify-between ${
                  plan.popular 
                    ? 'border-2 border-violet-600 shadow-xl dark:shadow-violet-950/20 scale-105' 
                    : 'border border-gray-200 dark:border-gray-800'
                }`}
              >
                {plan.popular && (
                  <Badge className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-violet-600 text-white font-bold tracking-wide">
                    Mais Popular
                  </Badge>
                )}
                
                <CardHeader className="text-center pb-4">
                  <div className="flex justify-center mb-2">
                    <plan.icon className={`h-10 w-10 ${plan.popular ? 'text-violet-600' : 'text-blue-500'}`} />
                  </div>
                  <CardTitle className="text-2xl font-bold">{plan.name}</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400 mt-2">
                    {plan.description}
                  </CardDescription>
                  <div className="text-xs text-muted-foreground mt-1 bg-muted/60 dark:bg-muted/30 py-1 px-2.5 rounded-full inline-block mx-auto font-medium">
                    {plan.credits} créditos no total
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-6 flex-grow flex flex-col justify-end">
                  {/* Price with promo anchor */}
                  <div className="text-center">
                    {plan.price > 0 ? (
                      <div className="flex flex-col items-center justify-center">
                        <div className="text-sm line-through text-muted-foreground font-medium">
                          De R$ {plan.originalPrice.toFixed(2).replace('.', ',')}
                        </div>
                        <div className="text-4xl font-extrabold text-gray-900 dark:text-white mt-1">
                          R$ {plan.price.toFixed(2).replace('.', ',')}
                          <span className="text-xs text-muted-foreground font-normal ml-1">
                            {" pagamento único"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-4xl font-extrabold text-gray-900 dark:text-white">
                        Grátis
                      </div>
                    )}
                  </div>

                  {/* Purchase Button */}
                  {plan.id === 'gratuito' ? (
                    <Button 
                      className="w-full bg-muted text-muted-foreground hover:bg-muted cursor-not-allowed"
                      disabled
                    >
                      Recebido no cadastro
                    </Button>
                  ) : (
                    <Button 
                      className={`w-full ${
                        plan.popular 
                          ? 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-bold' 
                          : 'bg-gray-900 hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100'
                      }`}
                      onClick={() => handlePurchase(plan.id)}
                      disabled={loading === plan.id}
                    >
                      {loading === plan.id ? (
                        <div className="flex items-center space-x-2 justify-center">
                          <Loader2 className="animate-spin h-4 w-4" />
                          <span>Processando...</span>
                        </div>
                      ) : (
                        <>
                          <Sparkles className="mr-2 h-4 w-4" />
                          Comprar {plan.name}
                        </>
                      )}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Como funciona */}
        <div className="mt-20 max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-4 text-gray-900 dark:text-white">
            Como funcionam os créditos?
          </h2>
          <p className="text-center text-gray-600 dark:text-gray-400 mb-10 max-w-xl mx-auto">
            Cada ferramenta consome uma quantidade de créditos. Use como quiser, sem planos fixos.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border text-center shadow-sm">
              <div className="text-3xl font-extrabold text-blue-600 mb-2">3 créditos</div>
              <p className="font-semibold text-sm">Análise de Currículo</p>
              <p className="text-xs text-muted-foreground mt-1">Revisão completa com IA</p>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border text-center shadow-sm">
              <div className="text-3xl font-extrabold text-purple-600 mb-2">1 crédito</div>
              <p className="font-semibold text-sm">Simulador de Entrevista</p>
              <p className="text-xs text-muted-foreground mt-1">Perguntas e feedback com IA</p>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <div className="mt-16 max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-8 text-gray-900 dark:text-white">
            Perguntas Frequentes
          </h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold mb-2 text-gray-900 dark:text-white">
                Como funcionam os créditos?
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Cada análise de currículo consome 3 créditos. cada simulação de entrevista consome 1 crédito. Créditos comprados valem por 2 meses.
              </p>
            </div>
            
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold mb-2 text-gray-900 dark:text-white">
                Qual plano escolher?
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Cosmonauta para testar, Astronauta para uso regular. Todos os planos oferecem a mesma qualidade de análise.
              </p>
            </div>
            
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold mb-2 text-gray-900 dark:text-white">
                Os créditos expiram?
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Os créditos comprados ou de cupom valem por 2 meses. Os 5 créditos do cadastro não expiram.
              </p>
            </div>
            
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold mb-2 text-gray-900 dark:text-white">
                Como funciona o pagamento?
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Aceitamos cartões de crédito e PIX. O pagamento é processado de forma segura pelo Stripe.
              </p>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-16 text-center">
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-8 text-white">
            <h2 className="text-2xl font-bold mb-4">
              Comece a melhorar seu currículo hoje!
            </h2>
            <p className="text-blue-100 mb-6">
              Análises precisas com IA para destacar seus pontos fortes
            </p>
            <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
              <Button 
                size="lg" 
                className="bg-white text-blue-600 hover:bg-gray-100 w-full sm:w-auto"
                onClick={() => window.location.href = '/analises/new'}
              >
                Analisar Currículo
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                className="bg-transparent border-white text-white hover:bg-white/10 w-full sm:w-auto"
                onClick={() => window.location.href = '/analise/exemplo'}
              >
                Ver Exemplo de Análise
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}