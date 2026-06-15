"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2, ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

import { getMembersAction } from "../../members/actions";
import { createInvoiceAction } from "../actions";
import { MemberDTO } from "@/lib/types";

// We need to extend the schema for the form to handle unitPrice as a decimal string, 
// then convert it to cents before submitting.
const formSchema = z.object({
  memberId: z.string().uuid({ message: "Please select a member" }),
  dueDate: z.string().min(1, { message: "Due date is required" }),
  currency: z.string().length(3).toLowerCase(),
  description: z.string().max(1000).optional(),
  items: z.array(
    z.object({
      description: z.string().min(1, { message: "Description is required" }).max(255),
      quantity: z.any().transform(Number).pipe(z.number().int().positive({ message: "Quantity must be positive" })),
      unitPriceStr: z.string().min(1, { message: "Price is required" }),
    })
  ).min(1, { message: "At least one item is required" }),
});

type FormValues = z.infer<typeof formSchema>;

function useInvoiceItemsFieldArray(form: ReturnType<typeof useForm<FormValues>>) {
  const items = form.watch("items");

  const fields = React.useMemo(
    () => items.map((item, index) => ({ ...item, id: `${index}-${item.description}-${item.quantity}-${item.unitPriceStr}` })),
    [items],
  );

  const append = React.useCallback(
    (item: FormValues["items"][number]) => {
      form.setValue("items", [...items, item], { shouldDirty: true, shouldValidate: true });
    },
    [form, items],
  );

  const remove = React.useCallback(
    (index: number) => {
      form.setValue(
        "items",
        items.filter((_, currentIndex) => currentIndex !== index),
        { shouldDirty: true, shouldValidate: true },
      );
    },
    [form, items],
  );

  return { fields, append, remove };
}

export default function NewInvoicePage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const router = useRouter();
  const [clubSlug, setClubSlug] = React.useState<string>("");
  const [members, setMembers] = React.useState<MemberDTO[]>([]);
  const [loadingMembers, setLoadingMembers] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [showPreview, setShowPreview] = React.useState(false);

  React.useEffect(() => {
    params.then((p) => setClubSlug(p.clubSlug));
  }, [params]);

  React.useEffect(() => {
    if (!clubSlug) return;
    const fetchMembers = async () => {
      try {
        const result = await getMembersAction(clubSlug, { page: 1, pageSize: 1000 });
        setMembers(result.data);
      } catch (error: unknown) {
        console.error("Failed to fetch members:", error);
        toast.error("Failed to load members");
      } finally {
        setLoadingMembers(false);
      }
    };
    fetchMembers();
  }, [clubSlug]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      memberId: "",
      dueDate: new Date().toISOString().split("T")[0],
      currency: "eur",
      description: "",
      items: [{ description: "", quantity: 1, unitPriceStr: "0.00" }],
    },
  });

  const { fields, append, remove } = useInvoiceItemsFieldArray(form);

  const watchItems = form.watch("items");
  const watchCurrency = form.watch("currency");
  const watchMemberId = form.watch("memberId");

  const calculateTotal = () => {
    return watchItems.reduce((total, item) => {
      const price = parseFloat(item.unitPriceStr || "0");
      const qty = item.quantity || 0;
      return total + (isNaN(price) ? 0 : price) * qty;
    }, 0);
  };

  const totalAmount = calculateTotal();

  const onSubmit = async (data: FormValues) => {
    if (!clubSlug) return;
    setIsSubmitting(true);
    try {
      const input = {
        memberId: data.memberId,
        dueDate: data.dueDate,
        currency: data.currency,
        description: data.description || undefined,
        items: data.items.map(item => ({
          description: item.description,
          quantity: item.quantity,
          unitPrice: Math.round(parseFloat(item.unitPriceStr) * 100), // Convert to cents
        })),
      };

      await createInvoiceAction(clubSlug, input);
      toast.success("Invoice created successfully");
      router.push(`/${clubSlug}/billing`);
    } catch (error) {
      console.error("Failed to create invoice:", error);
      toast.error("Failed to create invoice");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedMember = members.find(m => m.id === watchMemberId);

  if (showPreview) {
    return (
      <div className="w-full max-w-4xl mx-auto space-y-6 p-4 md:p-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button variant="ghost" size="icon" onClick={() => setShowPreview(false)}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-2xl font-bold tracking-tight">Preview Invoice</h1>
          </div>
          <div className="flex space-x-2">
            <Button variant="outline" onClick={() => setShowPreview(false)}>Edit</Button>
            <Button onClick={form.handleSubmit(onSubmit)} disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Invoice
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex justify-between">
              <div>
                <CardTitle className="text-3xl">INVOICE</CardTitle>
                <CardDescription className="mt-2">Draft</CardDescription>
              </div>
              <div className="text-right">
                <div className="font-medium">Amount Due</div>
                <div className="text-2xl font-bold">
                  {new Intl.NumberFormat("en", { style: "currency", currency: watchCurrency.toUpperCase() }).format(totalAmount)}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-8">
            <div className="flex justify-between">
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">Billed To</div>
                <div className="font-medium">{selectedMember ? `${selectedMember.firstName || ""} ${selectedMember.lastName || ""}`.trim() : "Unknown"}</div>
                <div className="text-sm text-muted-foreground">{selectedMember?.email}</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-medium text-muted-foreground mb-1">Due Date</div>
                <div className="font-medium">{form.getValues("dueDate") ? new Date(form.getValues("dueDate")).toLocaleDateString() : "-"}</div>
              </div>
            </div>

            {form.getValues("description") && (
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">Description</div>
                <div className="text-sm">{form.getValues("description")}</div>
              </div>
            )}

            <div>
              <div className="grid grid-cols-12 gap-4 border-b pb-2 text-sm font-medium text-muted-foreground">
                <div className="col-span-6">Description</div>
                <div className="col-span-2 text-right">Qty</div>
                <div className="col-span-2 text-right">Unit Price</div>
                <div className="col-span-2 text-right">Amount</div>
              </div>
              <div className="space-y-2 pt-2">
                {watchItems.map((item, index) => {
                  const price = parseFloat(item.unitPriceStr || "0");
                  const amount = (isNaN(price) ? 0 : price) * (item.quantity || 0);
                  return (
                    <div key={index} className="grid grid-cols-12 gap-4 text-sm">
                      <div className="col-span-6">{item.description || "-"}</div>
                      <div className="col-span-2 text-right">{item.quantity}</div>
                      <div className="col-span-2 text-right">
                        {new Intl.NumberFormat("en", { style: "currency", currency: watchCurrency.toUpperCase() }).format(isNaN(price) ? 0 : price)}
                      </div>
                      <div className="col-span-2 text-right font-medium">
                        {new Intl.NumberFormat("en", { style: "currency", currency: watchCurrency.toUpperCase() }).format(amount)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end border-t pt-4">
              <div className="w-64 space-y-2">
                <div className="flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span>{new Intl.NumberFormat("en", { style: "currency", currency: watchCurrency.toUpperCase() }).format(totalAmount)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6 p-4 md:p-8">
      <div className="flex items-center space-x-4">
        <Button variant="ghost" size="icon" render={<Link href={`/${clubSlug}/billing`} />}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">Create Invoice</h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(() => setShowPreview(true))} className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Invoice Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="memberId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Member</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={loadingMembers ? "Loading members..." : "Select a member"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {members.map((member) => (
                            <SelectItem key={member.id} value={member.id}>
                              {`${member.firstName || ""} ${member.lastName || ""}`.trim() || member.email || "Unknown"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Due Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select currency" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="eur">EUR (€)</SelectItem>
                          <SelectItem value="usd">USD ($)</SelectItem>
                          <SelectItem value="gbp">GBP (£)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description (Optional)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Invoice description or notes" 
                        className="resize-none" 
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Line Items</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ description: "", quantity: 1, unitPriceStr: "0.00" })}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Item
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {fields.map((field, index) => (
                <div key={field.id} className="flex flex-col md:flex-row gap-4 items-start">
                  <FormField
                    control={form.control}
                    name={`items.${index}.description`}
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormLabel className={index !== 0 ? "md:sr-only" : ""}>Description</FormLabel>
                        <FormControl>
                          <Input placeholder="Item description" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name={`items.${index}.quantity`}
                    render={({ field }) => (
                      <FormItem className="w-full md:w-24">
                        <FormLabel className={index !== 0 ? "md:sr-only" : ""}>Qty</FormLabel>
                        <FormControl>
                          <Input type="number" min="1" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`items.${index}.unitPriceStr`}
                    render={({ field }) => (
                      <FormItem className="w-full md:w-32">
                        <FormLabel className={index !== 0 ? "md:sr-only" : ""}>Price</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" min="0" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="w-full md:w-32 pt-2 md:pt-0">
                    <div className={`text-sm font-medium mb-2 ${index !== 0 ? "md:sr-only" : ""}`}>Amount</div>
                    <div className="h-10 flex items-center font-medium">
                      {new Intl.NumberFormat("en", { style: "currency", currency: watchCurrency.toUpperCase() }).format(
                        (parseFloat(watchItems[index]?.unitPriceStr || "0") || 0) * (watchItems[index]?.quantity || 0)
                      )}
                    </div>
                  </div>

                  <div className={`pt-2 md:pt-0 ${index === 0 ? "md:mt-8" : ""}`}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}

              <Separator className="my-4" />
              
              <div className="flex justify-end">
                <div className="w-64 space-y-2">
                  <div className="flex justify-between font-bold text-lg">
                    <span>Total</span>
                    <span>{new Intl.NumberFormat("en", { style: "currency", currency: watchCurrency.toUpperCase() }).format(totalAmount)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-end space-x-2">
              <Button type="button" variant="outline" render={<Link href={`/${clubSlug}/billing`} />}>
                Cancel
              </Button>
              <Button type="submit">Preview Invoice</Button>
            </CardFooter>
          </Card>
        </form>
      </Form>
    </div>
  );
}
