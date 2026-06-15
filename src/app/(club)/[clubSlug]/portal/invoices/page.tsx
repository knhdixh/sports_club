"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { CreditCard, FileText, AlertCircle, CheckCircle2 } from "lucide-react";

import { getMemberInvoicesBySlug } from "@/features/billing/portal";
import { payInvoice } from "@/features/billing/stripe";
import type { InvoiceDTO } from "@/lib/types";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function InvoicesPage() {
  const params = useParams<{ clubSlug: string }>();
  const [invoices, setInvoices] = React.useState<InvoiceDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [payingId, setPayingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function fetchInvoices() {
      if (!params?.clubSlug) return;
      try {
        const data = await getMemberInvoicesBySlug(params.clubSlug as string);
        setInvoices(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load invoices");
      } finally {
        setLoading(false);
      }
    }

    fetchInvoices();
  }, [params]);

  const handlePay = async (invoiceId: string) => {
    try {
      setPayingId(invoiceId);
      const { url } = await payInvoice(invoiceId);
      window.location.href = url;
    } catch (err) {
      console.error("Payment failed:", err);
      alert("Failed to initiate payment. Please try again.");
      setPayingId(null);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading invoices...</div>;
  }

  if (error) {
    return (
      <div className="p-8 text-center text-destructive flex flex-col items-center gap-2">
        <AlertCircle className="size-8" />
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Invoices</h1>
        <p className="text-muted-foreground">Manage and pay your club invoices.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Billing History</CardTitle>
          <CardDescription>View all your past and current invoices.</CardDescription>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground flex flex-col items-center gap-2">
              <FileText className="size-12 opacity-20" />
              <p>No invoices found.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => {
                  const isOverdue = invoice.status === "overdue" || 
                    (invoice.status === "sent" && invoice.dueDate && new Date(invoice.dueDate) < new Date());
                  
                  return (
                    <TableRow key={invoice.id} className={isOverdue ? "bg-destructive/5" : ""}>
                      <TableCell className="font-medium">
                        <Link 
                          href={`/${params?.clubSlug}/portal/invoices/${invoice.id}`}
                          className="hover:underline text-primary"
                        >
                          {invoice.referenceNumber || "N/A"}
                        </Link>
                      </TableCell>
                      <TableCell>{invoice.description || "Club Invoice"}</TableCell>
                      <TableCell>
                        {new Intl.NumberFormat("en-US", {
                          style: "currency",
                          currency: invoice.currency,
                        }).format(invoice.amount / 100)}
                      </TableCell>
                      <TableCell>
                        {invoice.dueDate ? format(new Date(invoice.dueDate), "MMM d, yyyy") : "N/A"}
                      </TableCell>
                      <TableCell>
                        {invoice.status === "paid" ? (
                          <Badge variant="default" className="bg-green-500 hover:bg-green-600">
                            <CheckCircle2 className="mr-1 size-3" /> Paid
                          </Badge>
                        ) : isOverdue ? (
                          <Badge variant="destructive">Overdue</Badge>
                        ) : invoice.status === "draft" ? (
                          <Badge variant="secondary">Draft</Badge>
                        ) : invoice.status === "cancelled" ? (
                          <Badge variant="outline">Cancelled</Badge>
                        ) : (
                          <Badge variant="secondary">Pending</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {(invoice.status === "sent" || invoice.status === "overdue" || invoice.status === "draft") && (
                          <Button 
                            size="sm" 
                            onClick={() => handlePay(invoice.id)}
                            disabled={payingId === invoice.id}
                          >
                            {payingId === invoice.id ? "Processing..." : (
                              <>
                                <CreditCard className="mr-2 size-4" />
                                Pay Now
                              </>
                            )}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
